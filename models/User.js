const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  uid: {
    type: String,
    unique: true,
    required: true,
  },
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
  phoneVerified: {
    type: Boolean,
    default: false,
  },
  phoneVerifiedAt: {
    type: Date,
    default: null,
  },
  photoURL: {
    type: String,
    default: null,
  },
  photoPath: {
    type: String,
    default: null,
  },
  photoHost: {
    type: String,
    default: null,
  },
  photoAccess: {
    type: String,
    enum: ["public", "private"],
    default: "public",
  },
  plan: {
    type: String,
    enum: ["basic", "silver", "gold", "pro", "free", "standard", "premium"],
    default: "basic",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("User", userSchema);
