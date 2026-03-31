const Razorpay = require("razorpay");

let razorpay = null;
const razorpayKeyId =
  process.env.RAZORPAY_KEY_ID ||
  process.env.RAZORPAY_KEY ||
  process.env.key_id;
const razorpayKeySecret =
  process.env.RAZORPAY_KEY_SECRET ||
  process.env.RAZORPAY_SECRET ||
  process.env.key_secret;

const normalizedRazorpayKeyId = razorpayKeyId ? razorpayKeyId.trim() : "";
const normalizedRazorpayKeySecret = razorpayKeySecret
  ? razorpayKeySecret.trim()
  : "";

// Initialize Razorpay only if credentials are provided
if (normalizedRazorpayKeyId && normalizedRazorpayKeySecret) {
  razorpay = new Razorpay({
    key_id: normalizedRazorpayKeyId,
    key_secret: normalizedRazorpayKeySecret,
  });
} else {
  console.log(
    "Razorpay credentials not configured. Payment features will be disabled.",
  );
}

module.exports = razorpay;
