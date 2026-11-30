const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const router = express.Router();

const cloudDB = require("./database");

async function readProviders() {
    const result = await cloudDB.query(
        "SELECT details FROM public.farm_providers"
    );
    return result.rows.map(row => row.details);
}

async function readBookings(userId) {
    const result = await cloudDB.query(
        "SELECT details FROM public.farm_bookings WHERE farmer_id = $1 OR owner_id = $1 ORDER BY created_at DESC",
        [userId]
    );
    return result.rows.map(row => row.details);
}

async function createBooking(b) {
    await cloudDB.query(
        "INSERT INTO public.farm_bookings (id,provider_id,owner_id,farmer_id,booking_date,status,details) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb)",
        [b.id,b.providerId,b.ownerId,b.farmerId,b.date,b.status,JSON.stringify(b)]
    );
}

async function updateStatus(b, previousStatus) {
    const result = await cloudDB.query(
        "UPDATE public.farm_bookings SET status = $1, details = jsonb_set(jsonb_set(details, '{status}', to_jsonb($1::text)), '{updatedAt}', to_jsonb($2::text)) WHERE id = $3 AND status = $4 RETURNING details",
        [b.status,b.updatedAt,b.id,previousStatus]
    );
    return result.rows[0]?.details;
}

async function addMessage(id, userId, message) {
    const result = await cloudDB.query(
        "UPDATE public.farm_bookings SET details = jsonb_set(details, '{messages}', (details->'messages') || $1::jsonb) WHERE id = $2 AND (owner_id = $3 OR farmer_id = $3) AND jsonb_array_length(details->'messages') < 500 RETURNING id",
        [JSON.stringify([message]),id,userId]
    );
    return result.rowCount === 1;
}
router.use((req, res, next) => {
    if (!req.session?.user?.id) {
        return res.status(401).json({
            success: false,
            message: "Please login first"
        });
    }

    req.userId = String(req.session.user.id);
    next();
});

// CREATE BOOKING

router.post("/", async (req, res) => {

    const body = req.body || {};
    const providers = await readProviders();

    const provider = providers.find(p =>
        p.id === body.providerId &&
        p.available === true &&
        p.ownerUserId
    );

    if (!provider) {
        return res.status(404).json({
            success: false,
            message: "Equipment unavailable"
        });
    }

    if (provider.ownerUserId === req.userId) {
        return res.status(400).json({
            success: false,
            message: "You cannot book your own equipment"
        });
    }

    const date = String(body.date || "");
    const location = String(body.location || "").trim();
    const notes = String(body.notes || "").trim();
    const quantity = Number(body.quantity);

    const parsedDate = new Date(date);
    const today = new Date(Date.now() + 19800000)
        .toISOString().slice(0, 10);

    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(parsedDate.getTime()) ||
        parsedDate.toISOString().slice(0, 10) !== date ||
        date < today ||
        location.length < 2 ||
        location.length > 150 ||
        notes.length > 500 ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > 10000
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter valid booking details"
        });
    }

    const bookings = await readBookings(req.userId);

    const duplicate = bookings.some(b =>
        b.providerId === provider.id &&
        b.farmerId === req.userId &&
        b.date === date &&
        ["pending", "accepted"].includes(b.status)
    );

    if (duplicate) {
        return res.status(409).json({
            success: false,
            message: "Booking request already exists"
        });
    }

    const booking = {
        id: crypto.randomUUID(),
        providerId: provider.id,
        ownerId: provider.ownerUserId,
        farmerId: req.userId,
        owner: provider.owner,
        equipment: provider.equipment,
        date,
        location,
        quantity,
        unit: provider.unit,
        rate: provider.price,
        estimatedTotal: Math.round(provider.price * quantity * 100) / 100,
        notes,
        status: "pending",
        messages: [],
        createdAt: new Date().toISOString()
    };

    await createBooking(booking);

    res.status(201).json({
        success: true,
        message: "Booking request submitted",
        booking
    });
});

// MY BOOKINGS AND OWNER REQUESTS

router.get("/", async (req, res) => {

    const bookings = (await readBookings(req.userId)).filter(b =>
        b.farmerId === req.userId ||
        b.ownerId === req.userId
    );

    res.json({
        success: true,
        userId: req.userId,
        bookings
    });
});

// UPDATE BOOKING STATUS

router.patch("/:id/status", async (req, res) => {

    const bookings = await readBookings(req.userId);

    const booking = bookings.find(b =>
        b.id === req.params.id &&
        (b.ownerId === req.userId ||
         b.farmerId === req.userId)
    );

    if (!booking) {
        return res.status(404).json({
            success: false,
            message: "Booking not found"
        });
    }

    const status = req.body?.status;
    const isOwner = booking.ownerId === req.userId;

    const allowed =
        (isOwner && booking.status === "pending" &&
            ["accepted", "rejected"].includes(status)) ||
        (isOwner && booking.status === "accepted" &&
            status === "completed") ||
        (!isOwner && booking.status === "pending" &&
            status === "cancelled");

    if (!allowed) {
        return res.status(400).json({
            success: false,
            message: "Invalid status change"
        });
    }

    if (status === "accepted" && bookings.some(b =>
        b.id !== booking.id &&
        b.providerId === booking.providerId &&
        b.date === booking.date &&
        b.status === "accepted"
    )) {
        return res.status(409).json({
            success: false,
            message: "Equipment already booked for this date"
        });
    }

    const previousStatus = booking.status;
    booking.status = status;
    booking.updatedAt = new Date().toISOString();

    const updated = await updateStatus(booking, previousStatus);
    if (!updated) {
        return res.status(409).json({success:false,message:"Booking status has changed"});
    }
    Object.assign(booking, updated);

    res.json({
        success: true,
        booking
    });
});

// PRIVATE BOOKING MESSAGES

router.post("/:id/messages", async (req, res) => {

    const bookings = await readBookings(req.userId);

    const booking = bookings.find(b =>
        b.id === req.params.id &&
        (b.ownerId === req.userId ||
         b.farmerId === req.userId)
    );

    if (!booking) {
        return res.status(404).json({
            success: false,
            message: "Booking not found"
        });
    }

    const text = String(req.body?.text || "").trim();

    if (!text || text.length > 1000 ||
        booking.messages.length >= 500) {
        return res.status(400).json({
            success: false,
            message: "Invalid message or message limit reached"
        });
    }

    const message = {
        id: crypto.randomUUID(),
        senderId: req.userId,
        text,
        createdAt: new Date().toISOString()
    };

    if (!(await addMessage(booking.id, req.userId, message))) {
        return res.status(409).json({success:false,message:"Message limit reached"});
    }

    res.status(201).json({
        success: true,
        message
    });
});

router.use((error, req, res, next) => {
    console.error("Booking error:", error.code || error.name);

    if (res.headersSent) return next(error);

    return res.status(error.code === "23505" ? 409 : 500).json({
        success: false,
        message: error.code === "23505"
            ? "Booking already exists or equipment is unavailable for this date"
            : "Unable to process booking"
    });
});

module.exports = router;
