const express = require("express");
const router = express.Router();
const razorpay = require("../razorpay");

router.post("/create-subscription", async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(400).json({
        success: false,
        message: "Razorpay not configured",
      });
    }

    const subscription = await razorpay.subscriptions.create({
      plan_id: "plan_xxxxx",
      customer_notify: 1,
      total_count: 12, // 12 months
    });

    res.json({ success: true, subscription });
  } catch (err) {
    // console.log(err);
    res.status(500).json({ success: false, message: "error" });
  }
});

module.exports = router;
