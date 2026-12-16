const mongoose = require("mongoose");
// Leave preferencePercent optional so existing items need no migration or default score.
const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 140 },
    description: { type: String, default: "", maxlength: 1000 },
    url: { type: String, default: "", maxlength: 1200 },
    budget: { type: Number, default: null, min: 0, max: 100000000 },
    preferencePercent: {
      type: Number,
      min: 0,
      max: 100,
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: "Preference must be a whole number from 0 to 100.",
      },
    },
  },
  { _id: true },
);
const schema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: true,
    },
    eventId: { type: String, required: true },
    items: { type: [itemSchema], default: [] },
  },
  { timestamps: true },
);
schema.index({ eventId: 1, employeeId: 1 }, { unique: true });
module.exports = mongoose.model("Wishlist", schema);
