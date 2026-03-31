const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema({
  razorpayPaymentId: {
    type: String,
    unique: true,
    required: true,
  },
  razorpayOrderId: {
    type: String,
    required: true,
  },
  amount: {
    type: Number,
    required: true,
  },
  user: {
    type: mongoose.Schema.Types.String,
    ref: "User",
    required: true,
  },
  plan: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Payment", paymentSchema);
