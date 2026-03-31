const mongoose = require("mongoose");

const leadSchema = new mongoose.Schema({
  propertyId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property",
    required: true,
    index: true,
  },
  propertyOwnerUid: {
    type: String,
    required: true,
    index: true,
  },
  customerName: {
    type: String,
    required: true,
    trim: true,
  },
  customerPhone: {
    type: String,
    required: true,
    trim: true,
  },
  customerEmail: {
    type: String,
    default: "",
    trim: true,
    lowercase: true,
  },
  message: {
    type: String,
    default: "",
    trim: true,
  },
  source: {
    type: String,
    default: "homepage",
    trim: true,
  },
  status: {
    type: String,
    enum: ["new", "contacted", "closed"],
    default: "new",
    index: true,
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

leadSchema.pre("save", function updateTimestamp(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model("Lead", leadSchema);
