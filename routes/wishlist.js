const express = require("express"),
  mongoose = require("mongoose");
const Wishlist = require("../models/Wishlist"),
  Assignment = require("../models/Assignment"),
  Event = require("../models/Event");
const { csrf, requireRole } = require("../middleware/authMiddleware");
const { eventId } = require("../services/eventService");
const router = express.Router();
router.use(requireRole("employee"));
function validate(v) {
  if (!v || typeof v.name !== "string" || !v.name.trim() || v.name.length > 140)
    throw Object.assign(
      new Error("Please enter an item name (up to 140 characters)."),
      { status: 400 },
    );
  const description = v.description ?? "",
    url = v.url ?? "",
    budget = v.budget ?? null;
  if (
    typeof description !== "string" ||
    description.length > 1000 ||
    typeof url !== "string" ||
    url.length > 1200
  )
    throw Object.assign(new Error("Description or link is too long."), {
      status: 400,
    });
  if (url) {
    let parsed;
    try {
      parsed = new URL(url);
    } catch {}
    if (
      !parsed ||
      !["https:", "http:"].includes(parsed.protocol) ||
      parsed.username ||
      parsed.password
    )
      throw Object.assign(
        new Error("Please enter a valid HTTPS or HTTP product link."),
        { status: 400 },
      );
  }
  if (
    budget !== null &&
    (typeof budget !== "number" ||
      !Number.isFinite(budget) ||
      budget < 0 ||
      budget > 100000000)
  )
    throw Object.assign(new Error("Budget must be a positive number."), {
      status: 400,
    });
  const item = {
    name: v.name.trim(),
    description: description.trim(),
    url: url.trim(),
    budget,
  };
  // Older clients omit this field: preserve any saved score on edit. Null explicitly clears it.
  if (Object.prototype.hasOwnProperty.call(v, "preferencePercent")) {
    const preference = v.preferencePercent;
    if (
      preference !== null &&
      (typeof preference !== "number" ||
        !Number.isInteger(preference) ||
        preference < 0 ||
        preference > 100)
    )
      throw Object.assign(
        new Error(
          "Preference must be a whole number from 0 to 100, or left blank.",
        ),
        { status: 400 },
      );
    item.preferencePercent = preference;
  }
  return item;
}
router.get("/me", async (req, res, next) => {
  try {
    const doc = await Wishlist.findOne({
      eventId: eventId(),
      employeeId: req.user._id,
    });
    res.json({ items: doc?.items || [] });
  } catch (e) {
    next(e);
  }
});
router.post("/me", csrf, async (req, res, next) => {
  try {
    const item = validate(req.body);
    let doc = await Wishlist.findOneAndUpdate(
      { eventId: eventId(), employeeId: req.user._id },
      { $setOnInsert: { eventId: eventId(), employeeId: req.user._id } },
      { upsert: true, new: true },
    );
    if (doc.items.length >= 30)
      return res
        .status(400)
        .json({ error: "Wishlists may contain up to 30 items." });
    doc.items.push(item);
    await doc.save();
    res.status(201).json({ items: doc.items });
  } catch (e) {
    next(e);
  }
});
router.put("/me/:itemId", csrf, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId))
      return res.status(404).json({ error: "Item not found." });
    const item = validate(req.body);
    const doc = await Wishlist.findOne({
      eventId: eventId(),
      employeeId: req.user._id,
    });
    const existing = doc?.items.id(req.params.itemId);
    if (!existing) return res.status(404).json({ error: "Item not found." });
    existing.set(item);
    await doc.save();
    res.json({ items: doc.items });
  } catch (e) {
    next(e);
  }
});
router.delete("/me/:itemId", csrf, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.itemId))
      return res.status(404).json({ error: "Item not found." });
    const doc = await Wishlist.findOne({
      eventId: eventId(),
      employeeId: req.user._id,
    });
    const item = doc?.items.id(req.params.itemId);
    if (!item) return res.status(404).json({ error: "Item not found." });
    item.deleteOne();
    await doc.save();
    res.json({ items: doc.items });
  } catch (e) {
    next(e);
  }
});
router.get("/recipient", async (req, res, next) => {
  try {
    // Use a snapshot transaction and fence the event version so reset/reveal cannot
    // leave a stale recipient response from an invalidated round.
    const session = await mongoose.startSession();
    try {
      let answer;
      await session.withTransaction(
        async () => {
          const event = await Event.findOne({ eventId: eventId() }).session(
            session,
          );
          if (!event?.assignmentsGenerated)
            throw Object.assign(
              new Error("Names have not been shuffled yet."),
              { status: 409 },
            );
          const assignment = await Assignment.findOne({
            eventId: eventId(),
            round: event.currentRound,
            giverId: req.user._id,
            isRevealed: true,
          }).session(session);
          if (!assignment)
            throw Object.assign(
              new Error(
                "Reveal your recipient first to unlock their wishlist.",
              ),
              { status: 403 },
            );
          await Event.updateOne(
            { _id: event._id, currentRound: event.currentRound },
            { $inc: { operationVersion: 1 } },
            { session },
          );
          const doc = await Wishlist.findOne({
            eventId: eventId(),
            employeeId: assignment.recipientId,
          }).session(session);
          answer = { items: doc?.items || [], round: event.currentRound };
        },
        { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } },
      );
      res.json(answer);
    } finally {
      await session.endSession();
    }
  } catch (e) {
    next(e);
  }
});
module.exports = router;
