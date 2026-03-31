const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema({
  uid: {
    // user uid who owns the property
    type: String,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    default: "",
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
  },
  approvalStatus: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
  },
  reviewNote: {
    type: String,
    default: "",
  },
  reviewedByUid: {
    type: String,
    default: null,
  },
  reviewedAt: {
    type: Date,
    default: null,
  },
  showOnHomepage: {
    type: Boolean,
    default: true,
  },
  imagePath: {
    type: String,
    default: null,
  },
  imageHost: {
    type: String,
    default: null,
  },
  imageAccess: {
    type: String,
    enum: ["public", "private"],
    default: "public",
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Property", propertySchema);
