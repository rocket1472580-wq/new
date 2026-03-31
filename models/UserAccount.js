const mongoose = require("mongoose");

const userAccountSchema = new mongoose.Schema({
  fullname: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
  },
  phone: {
    type: String,
    required: true,
  },
  password: {
    type: String,
    required: true,
  },
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
  createdByAdmin: {
    type: Boolean,
    default: false,
  },
  verificationStatus: {
    type: String,
    enum: ["not_required", "pending", "verified"],
    default: "not_required",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("UserAccount", userAccountSchema);
