const mongoose = require("mongoose");

const userPlanSchema = new mongoose.Schema({
  uid: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  plan: {
    type: String,
    enum: ["basic", "silver", "gold", "pro", "free", "standard", "premium"],
    default: "basic",
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("UserPlan", userPlanSchema);
