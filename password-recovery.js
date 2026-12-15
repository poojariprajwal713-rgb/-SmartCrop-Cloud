const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const db = require("./database");
const { sendPasswordResetEmail } = require("./password-email");

const router = express.Router();

const attempts = new Map();

function limitRequests(req, res, next) {
    const now = Date.now();
    const key = req.ip + ":" + req.path;

    for (const [k, v] of attempts) {
        if (v.expires <= now) attempts.delete(k);
    }

    if (!attempts.has(key) && attempts.size >= 10000) {
        return res.status(429).json({
            success: false,
            message: "Please try again later."
        });
    }

    const entry = attempts.get(key) || {
        count: 0,
        expires: now + 15 * 60 * 1000
    };

    entry.count++;
    attempts.set(key, entry);

    if (entry.count > 5) {
        return res.status(429).json({
            success: false,
            message: "Too many requests. Try again in 15 minutes."
        });
    }

    next();
}

function hashToken(token) {
    return crypto.createHash("sha256")
        .update(token)
        .digest("hex");
}

router.post("/forgot-password", limitRequests, async (req, res) => {
    res.set("Cache-Control", "no-store");

    const email = String(req.body.email || "")
        .trim().toLowerCase();

    if (email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid email address."
        });
    }

    const reply = {
        success: true,
        message: "If your email is registered, a reset link will be sent."
    };

    try {
        const user = (await db.query(
            "SELECT id, email FROM public.users WHERE email = $1",
            [email]
        )).rows[0];

        if (!user) return res.json(reply);

        const token = crypto.randomBytes(32).toString("hex");
        const tokenHash = hashToken(token);

        const client = await db.connect();
        let created = false;

        try {
            await client.query("BEGIN");

            await client.query(
                "SELECT id FROM public.users WHERE id = $1 FOR UPDATE",
                [user.id]
            );

            // Persistent password recovery limits
            await client.query(
                "SELECT pg_advisory_xact_lock(824601)"
            );

            await client.query(`
                DELETE FROM public.password_resets
                WHERE created_at < NOW() - INTERVAL '48 hours'
            `);

            const limits = await client.query(
                `SELECT
                    COUNT(*) FILTER (
                        WHERE user_id = $1
                        AND created_at > NOW() - INTERVAL '5 minutes'
                    )::int AS recent_count,

                    COUNT(*) FILTER (
                        WHERE user_id = $1
                        AND created_at > NOW() - INTERVAL '24 hours'
                    )::int AS account_count,

                    COUNT(*) FILTER (
                        WHERE created_at > NOW() - INTERVAL '24 hours'
                    )::int AS total_count

                 FROM public.password_resets`,
                [user.id]
            );

            const usage = limits.rows[0];

            if (usage.recent_count === 0 &&
                usage.account_count < 3 &&
                usage.total_count < 100) {
                await client.query(
                    `INSERT INTO public.password_resets
                     (user_id, token_hash, expires_at)
                     VALUES ($1, $2, NOW() + INTERVAL '15 minutes')`,
                    [user.id, tokenHash]
                );
                created = true;
            }

            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }

        res.json(reply);

        if (created) {
            try {
                await sendPasswordResetEmail(user.email, token);
                console.log("Password reset email accepted.");
            } catch (error) {
                await db.query(
                    "UPDATE public.password_resets SET used_at = NOW() WHERE token_hash = $1",
                    [tokenHash]
                );
                console.error("Password reset email failed.");
            }
        }

    } catch (error) {
        console.error("Password recovery error:", error.code || error.name);

        if (!res.headersSent) res.json(reply);
    }
});

router.post("/reset-password", limitRequests, async (req, res) => {
    res.set("Cache-Control", "no-store");

    const token = String(req.body.token || "");
    const password = String(req.body.password || "");
    const confirmPassword = String(req.body.confirmPassword || "");

    if (!/^[a-f0-9]{64}$/.test(token)) {
        return res.status(400).json({
            success: false,
            message: "Invalid reset link."
        });
    }

    if (password.length < 8 ||
        Buffer.byteLength(password, "utf8") > 72 ||
        password !== confirmPassword) {
        return res.status(400).json({
            success: false,
            message: "Passwords must match and contain at least 8 characters, up to 72 bytes."
        });
    }

    let client;

    try {
        client = await db.connect();
        await client.query("BEGIN");

        const tokenHash = hashToken(token);

        const reset = (await client.query(
            `SELECT user_id FROM public.password_resets
             WHERE token_hash = $1
             AND used_at IS NULL
             AND expires_at > NOW()`,
            [tokenHash]
        )).rows[0];

        if (!reset) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Reset link is invalid or expired."
            });
        }

        await client.query(
            "SELECT id FROM public.users WHERE id = $1 FOR UPDATE",
            [reset.user_id]
        );

        const valid = await client.query(
            `UPDATE public.password_resets
             SET used_at = NOW()
             WHERE token_hash = $1
             AND used_at IS NULL
             AND expires_at > NOW()
             RETURNING id`,
            [tokenHash]
        );

        if (!valid.rowCount) {
            await client.query("ROLLBACK");
            return res.status(400).json({
                success: false,
                message: "Reset link is invalid or expired."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await client.query(
            "UPDATE public.users SET password = $1, auth_version = auth_version + 1 WHERE id = $2",
            [hashedPassword, reset.user_id]
        );

        await client.query(
            `UPDATE public.password_resets
             SET used_at = NOW()
             WHERE user_id = $1 AND used_at IS NULL`,
            [reset.user_id]
        );

        await client.query(
            `DELETE FROM public.session
             WHERE sess->'user'->>'id' = $1`,
            [reset.user_id]
        );

        await client.query("COMMIT");

        req.session.destroy(() => {
            res.clearCookie("connect.sid", { path: "/" });

            res.json({
                success: true,
                message: "Password reset successful. Please login again."
            });
        });

    } catch (error) {
        if (client) await client.query("ROLLBACK").catch(() => {});

        console.error("Password reset error:", error.code || error.name);

        res.status(500).json({
            success: false,
            message: "Unable to reset password. Please try again."
        });
    } finally {
        if (client) client.release();
    }
});

module.exports = router;