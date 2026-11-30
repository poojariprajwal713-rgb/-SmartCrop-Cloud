const express = require("express");
const router = express.Router();

const cache = new Map();

const categories = {
    tractor: "tractor|farm machinery|agricultural machinery",
    harvester: "harvester|harvesting|farm machinery",
    "power-tiller": "power tiller|farm machinery",
    sprayer: "sprayer|agricultural equipment",
    thresher: "thresher|farm machinery",
    "seed-drill": "seed drill|farm machinery",
    rotavator: "rotavator|farm machinery",
    "water-pump": "water pump|irrigation|pump",
    cultivator: "cultivator|farm machinery",
    plough: "plough|farm machinery",
    "brush-cutter": "brush cutter|agricultural equipment",
    transport: "agricultural transport|farm transport",
    shops: "agro|agri|fertilizer|fertiliser|seed|pesticide",
    repair: "tractor repair|farm machinery repair",
    other: "agro|agri|farm machinery",
    all: "agro|agri|tractor|harvester|farm machinery|fertilizer|fertiliser|seed|irrigation"
};

let busy = false;

router.get("/", async (req, res) => {

    const location = String(req.query.location || "").trim();
    const equipment = String(req.query.equipment || "all");

    const allowedRadii = [10, 20, 25, 50, 100];
    const requestedRadius = Number(req.query.radius || 20);

    const radius = allowedRadii.includes(requestedRadius)
        ? requestedRadius
        : 20;

    const radiusMeters = radius * 1000;

    if (location.length < 2 || location.length > 120) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid village or town."
        });
    }

    if (!Object.hasOwn(categories, equipment)) {
        return res.status(400).json({
            success: false,
            message: "Invalid equipment category."
        });
    }

    const key = location.toLowerCase() + "|" + equipment + "|" + radius;

    const saved = cache.get(key);

    if (saved && Date.now() - saved.time < 3600000) {
        return res.json(saved.data);
    }

    if (busy) {
        return res.status(429).json({
            success: false,
            message: "Search busy. Please try again shortly."
        });
    }

    busy = true;

    try {

        const geoUrl = new URL(
            "https://nominatim.openstreetmap.org/search"
        );

        geoUrl.searchParams.set("q", location);
        geoUrl.searchParams.set("format", "json");
        geoUrl.searchParams.set("countrycodes", "in");
        geoUrl.searchParams.set("limit", "1");

        const geoResponse = await fetch(geoUrl, {
            headers: {
                "User-Agent": "SmartCrop-Academic-Prototype/1.0"
            },
            signal: AbortSignal.timeout(15000)
        });

        if (!geoResponse.ok) {
            throw new Error("Location service unavailable");
        }

        const places = await geoResponse.json();

        if (!places.length) {
            return res.json({
                success: true,
                count: 0,
                services: [],
                message: "Location not found."
            });
        }

        const lat = Number(places[0].lat);
        const lon = Number(places[0].lon);

        if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
            throw new Error("Invalid coordinates");
        }

        const pattern = categories[equipment];

        const query = `
            [out:json][timeout:25];
            (
                nwr["name"~"${pattern}",i]
                (around:${radiusMeters},${lat},${lon});

                nwr["shop"~"^(agrarian|farm|tractor|garden_centre)$"]
                (around:${radiusMeters},${lat},${lon});
            );
            out center 60;
        `;

        const response = await fetch(
            "https://overpass-api.de/api/interpreter",
            {
                method: "POST",
                body: new URLSearchParams({ data: query }),
                signal: AbortSignal.timeout(40000)
            }
        );

        if (!response.ok) {
            throw new Error("Map service unavailable");
        }

        const result = await response.json();

        const services = (result.elements || [])
            .filter(item => item.tags?.name)
            .map(item => {

                const tags = item.tags;

                return {
                    id: item.type + "-" + item.id,
                    name: tags.name,
                    address: [
                        tags["addr:street"],
                        tags["addr:village"],
                        tags["addr:city"],
                        tags["addr:postcode"]
                    ].filter(Boolean).join(", "),
                    phone: tags["contact:phone"] ||
                           tags.phone || "",
                    lat: item.lat ?? item.center?.lat,
                    lon: item.lon ?? item.center?.lon,
                    source: "OpenStreetMap",
                    verified: false
                };
            });

        const unique = Array.from(
            new Map(
                services.map(item => [item.id, item])
            ).values()
        );

        const data = {
            success: true,
            location: places[0].display_name,
            count: unique.length,
            services: unique
        };

        if (cache.size >= 100) {
            cache.delete(cache.keys().next().value);
        }

        cache.set(key, {
            time: Date.now(),
            data
        });

        return res.json(data);

    } catch (error) {

        console.error("Farm discovery:", error.message);

        return res.status(503).json({
            success: false,
            message: "Nearby services temporarily unavailable. Use Google Maps."
        });

    } finally {

        await new Promise(resolve => setTimeout(resolve, 1000));
        busy = false;
    }
});

module.exports = router;

