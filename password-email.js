async function sendPasswordResetEmail(email, token) {
    const apiKey = process.env.BREVO_API_KEY;
    const senderEmail = process.env.BREVO_SENDER_EMAIL;
    const senderName = process.env.BREVO_SENDER_NAME || "SmartCrop";

    if (!apiKey || !senderEmail) {
        throw new Error("Email service is not configured.");
    }

    const resetLink =
        (process.env.NODE_ENV === "production"
        ? "https://smartcrop-cloud.onrender.com"
        : "http://localhost:3001") + "/reset-password.html#token=" +
        encodeURIComponent(token);

    const response = await fetch(
        "https://api.brevo.com/v3/smtp/email",
        {
            method: "POST",
            headers: {
                "api-key": apiKey,
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            signal: AbortSignal.timeout(15000),
            body: JSON.stringify({
                sender: {
                    name: senderName,
                    email: senderEmail
                },
                to: [{ email }],
                subject: "SmartCrop - Reset Your Password",
                htmlContent: `
                    <div style="font-family:Arial;padding:25px;background:#f0fdf4">
                        <h1 style="color:#166534">SmartCrop</h1>
                        <h2>Reset Your Password</h2>
                        <p>We received a password reset request.</p>
                        <p>Click below to create a new password.</p>
                        <a href="${resetLink}"
                           style="display:inline-block;background:#166534;color:white;padding:15px 25px;border-radius:10px;text-decoration:none">
                           Reset Password
                        </a>
                        <p>This link expires in 15 minutes.</p>
                        <p>If you did not request this, ignore this email.</p>
                        <hr>
                        <p>SmartCrop - Smart Farming, Better Future</p>
                    </div>
                `
            })
        }
    );

    if (!response.ok) {
        throw new Error("Email delivery failed: " + response.status);
    }

    return true;
}

module.exports = { sendPasswordResetEmail };