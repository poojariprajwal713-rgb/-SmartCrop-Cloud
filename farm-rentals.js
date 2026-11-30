const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const router = express.Router();

const cloudDB = require("./database");

async function readProviders() {
    const result = await cloudDB.query(
        "SELECT details FROM public.farm_providers ORDER BY created_at DESC"
    );

    return result.rows.map(row => row.details);
}

async function saveProvider(provider) {
    await cloudDB.query(
        "INSERT INTO public.farm_providers (id,owner_user_id,phone,equipment,location,details) VALUES ($1,$2,$3,$4,$5,$6::jsonb)",
        [
            provider.id,
            provider.ownerUserId,
            provider.phone,
            provider.equipment,
            provider.location,
            JSON.stringify(provider)
        ]
    );
}
const equipmentTypes = [
    "tractor",
    "harvester",
    "power-tiller",
    "sprayer",
    "thresher",
    "seed-drill",
    "rotavator",
    "water-pump",
    "cultivator",
    "plough",
    "brush-cutter",
    "transport",
    "other"
];

router.get("/", async (req, res) => {

    try {

        let providers = await readProviders();

        const location = String(
            req.query.location || ""
        ).trim().toLowerCase();

        const equipment = String(
            req.query.equipment || ""
        );

        const maxPrice = Number(req.query.maxPrice || 0);

        const unit = String(req.query.unit || "");

        providers = providers.filter(p => p.available === true);

        if (location) {
            providers = providers.filter(p =>
                p.location.toLowerCase().includes(location)
            );
        }

        if (equipment && equipment !== "all") {
            providers = providers.filter(p =>
                p.equipment === equipment
            );
        }

        if (unit) {
            providers = providers.filter(p => p.unit === unit);
        }

        if (maxPrice > 0 && unit) {
            providers = providers.filter(p =>
                p.price <= maxPrice
            );
        }

        if (unit) {
            providers.sort((a, b) => a.price - b.price);
        }

        res.json({
            success: true,
            count: providers.length,
            providers
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: "Unable to load rental providers"
        });
    }
});

router.post("/", async (req, res) => {

    if (!req.session?.user?.id) {
        return res.status(401).json({
            success: false,
            message: "Please login to register equipment"
        });
    }


    try {

        const body = req.body || {};

        const owner = String(body.owner || "").trim();

        const phone = String(body.phone || "")
            .replace(/\D/g, "");

        const equipment = String(body.equipment || "");

        const location = String(body.location || "").trim();

        const price = Number(body.price);

        const unit = String(body.unit || "");

        const description = String(
            body.description || ""
        ).trim();

        if (
            owner.length < 2 ||
            owner.length > 100 ||
            location.length < 2 ||
            location.length > 150 ||
            description.length > 500 ||
            !equipmentTypes.includes(equipment) ||
            !Number.isFinite(price) ||
            price <= 0 ||
            price > 1000000 ||
            !["hour", "day", "acre"].includes(unit)
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter valid equipment details"
            });
        }

        if (!/^[6-9]\d{9}$/.test(phone)) {

            return res.status(400).json({
                success: false,
                message: "Enter a valid Indian mobile number"
            });
        }

        if (body.consent !== true) {

            return res.status(400).json({
                success: false,
                message: "Contact sharing consent is required"
            });
        }

        const providers = await readProviders();

        const duplicate = providers.some(p =>
            p.phone === phone &&
            p.equipment === equipment &&
            p.location.toLowerCase() === location.toLowerCase()
        );

        if (duplicate) {

            return res.status(409).json({
                success: false,
                message: "Equipment is already registered"
            });
        }

        const provider = {
            id: crypto.randomUUID(),
            ownerUserId: String(req.session.user.id),
            owner,
            phone,
            equipment,
            location,
            price,
            unit,
            description,
            available: body.available === true,
            verified: false,
            createdAt: new Date().toISOString()
        };

        await saveProvider(provider);

        res.status(201).json({
            success: true,
            message: "Equipment registered successfully",
            provider
        });

    } catch (error) {

        res.status(error.code === "23505" ? 409 : 500).json({
            success: false,
            message: error.code === "23505" ? "Equipment is already registered" : "Unable to register equipment"
        });
    }
});

module.exports = router;

