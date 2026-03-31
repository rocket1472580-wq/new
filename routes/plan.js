require("dotenv").config();
const express = require("express");
const crypto = require("crypto");
const router = express.Router();
const User = require("../models/User");
const Property = require("../models/Property");
const UserPlan = require("../models/UserPlan");
const Payment = require("../models/Payment");
const {
  SUBSCRIPTION_PLANS,
  normalizePlanKey,
  getPlanConfig,
  getAllPlans,
} = require("../utils/subscriptionPlans");

let razorpay = null;
const razorpayKeyId =
  process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY || process.env.key_id;
const razorpayKeySecret =
  process.env.RAZORPAY_KEY_SECRET ||
  process.env.RAZORPAY_SECRET ||
  process.env.key_secret;

const normalizedRazorpayKeyId = razorpayKeyId ? razorpayKeyId.trim() : "";
const normalizedRazorpayKeySecret = razorpayKeySecret
  ? razorpayKeySecret.trim()
  : "";

if (normalizedRazorpayKeyId && normalizedRazorpayKeySecret) {
  const Razorpay = require("razorpay");
  razorpay = new Razorpay({
    key_id: normalizedRazorpayKeyId,
    key_secret: normalizedRazorpayKeySecret,
  });
} else {
  // console.log("Razorpay not configured. Plan routes will use local catalog.");
}

async function persistUserPlan(uid, normalizedPlan) {
  const userPlan = await UserPlan.findOneAndUpdate(
    { uid },
    { plan: normalizedPlan, updatedAt: new Date() },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );

  const user = await User.findOne({ uid });
  if (user) {
    user.plan = normalizedPlan;
    await user.save();
  }

  return userPlan;
}

function buildSafeReceipt(uid, plan) {
  const ts = Date.now().toString(36);
  const uidHash = crypto
    .createHash("sha1")
    .update(String(uid))
    .digest("hex")
    .slice(0, 12);
  const planPart = String(plan || "pln")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 3);

  // Razorpay limit: <= 40 chars
  return `plan_${planPart}_${ts}_${uidHash}`.slice(0, 40);
}

router.get("/", async (req, res) => {
  try {
    const plans = getAllPlans();

    if (!razorpay) {
      return res.json({
        success: true,
        plans,
      });
    }

    const razorpayPlans = await razorpay.plans.list({ count: 100 });
    res.json({
      success: true,
      plans,
      razorpayPlans: razorpayPlans.items || [],
    });
  } catch (error) {
    // console.error("Error fetching plans:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch plans",
      plans: getAllPlans(),
    });
  }
});

router.get("/catalog", (req, res) => {
  res.json({
    success: true,
    plans: getAllPlans(),
  });
});

router.get("/user/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    const [user, userPlan] = await Promise.all([
      User.findOne({ uid }, "uid plan"),
      UserPlan.findOne({ uid }, "uid plan"),
    ]);
    const normalizedPlan = normalizePlanKey(userPlan?.plan || user?.plan);
    const plan = getPlanConfig(normalizedPlan);
    const propertiesAdded = await Property.countDocuments({ uid });

    res.json({
      success: true,
      user: {
        uid,
        plan: normalizedPlan,
      },
      plan,
      usage: {
        propertiesAdded,
        propertiesAllowed: plan.propertyLimit,
        propertiesRemaining: Math.max(plan.propertyLimit - propertiesAdded, 0),
      },
      hasDatabaseUser: !!user,
      hasStoredPlan: !!userPlan,
    });
  } catch (error) {
    // console.error("Error fetching user plan:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch user plan",
      error: error.message,
    });
  }
});

router.post("/select", async (req, res) => {
  try {
    const { uid, plan } = req.body;
    if (!uid || !plan) {
      return res.status(400).json({
        success: false,
        message: "uid and plan are required",
      });
    }

    const normalizedPlan = normalizePlanKey(plan);
    if (!SUBSCRIPTION_PLANS[normalizedPlan]) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan selected",
      });
    }

    if (normalizedPlan !== "basic") {
      return res.status(402).json({
        success: false,
        message: "Paid plans require successful Razorpay payment.",
      });
    }

    const userPlan = await persistUserPlan(uid, normalizedPlan);
    const propertiesAdded = await Property.countDocuments({ uid });
    const selectedPlan = getPlanConfig(normalizedPlan);

    res.json({
      success: true,
      message: `Plan changed to ${selectedPlan.name}`,
      user: {
        uid: userPlan.uid,
        plan: userPlan.plan,
      },
      plan: selectedPlan,
      usage: {
        propertiesAdded,
        propertiesAllowed: selectedPlan.propertyLimit,
        propertiesRemaining: Math.max(
          selectedPlan.propertyLimit - propertiesAdded,
          0,
        ),
      },
    });
  } catch (error) {
    // console.error("Error selecting plan:", error);
    res.status(500).json({
      success: false,
      message: "Failed to select plan",
      error: error.message,
    });
  }
});

router.post("/purchase/order", async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(400).json({
        success: false,
        message: "Razorpay is not configured on server.",
      });
    }

    const { uid, plan } = req.body;
    if (!uid || !plan) {
      return res.status(400).json({
        success: false,
        message: "uid and plan are required",
      });
    }

    const normalizedPlan = normalizePlanKey(plan);
    const selectedPlan = getPlanConfig(normalizedPlan);
    if (!selectedPlan) {
      return res.status(400).json({
        success: false,
        message: "Invalid plan selected",
      });
    }

    if (selectedPlan.pricePaise <= 0) {
      return res.status(400).json({
        success: false,
        message: "Basic plan is free and does not require payment.",
      });
    }

    const order = await razorpay.orders.create({
      amount: selectedPlan.pricePaise,
      currency: "INR",
      receipt: buildSafeReceipt(uid, normalizedPlan),
      notes: {
        uid,
        plan: normalizedPlan,
      },
    });

    res.status(200).json({
      success: true,
      keyId: normalizedRazorpayKeyId,
      order,
      plan: selectedPlan,
    });
  } catch (error) {
    // console.error("Error creating Razorpay order:", error);
    const statusCode =
      typeof error?.statusCode === "number" ? error.statusCode : 500;
    const message =
      error?.error?.description ||
      error?.description ||
      error?.message ||
      "Failed to create payment order";

    res.status(statusCode).json({
      success: false,
      message,
    });
  }
});

router.post("/purchase/verify", async (req, res) => {
  try {
    if (!razorpay || !normalizedRazorpayKeySecret) {
      return res.status(400).json({
        success: false,
        message: "Razorpay is not configured on server.",
      });
    }

    const {
      uid,
      plan,
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: signature,
    } = req.body;

    if (!uid || !plan || !orderId || !paymentId || !signature) {
      return res.status(400).json({
        success: false,
        message: "Missing payment verification fields",
      });
    }

    // prevent re‑using the same Razorpay payment ID
    const existingPayment = await Payment.findOne({
      razorpayPaymentId: paymentId,
    });
    if (existingPayment) {
      return res.status(400).json({
        success: false,
        message: "Payment already processed",
      });
    }

    const normalizedPlan = normalizePlanKey(plan);
    const selectedPlan = getPlanConfig(normalizedPlan);
    if (!selectedPlan || selectedPlan.pricePaise <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid paid plan selected",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", normalizedRazorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    if (expectedSignature !== signature) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment signature",
      });
    }

    const order = await razorpay.orders.fetch(orderId);
    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Razorpay order not found",
      });
    }

    if (Number(order.amount) !== Number(selectedPlan.pricePaise)) {
      return res.status(400).json({
        success: false,
        message: "Order amount mismatch",
      });
    }

    if (order.notes?.uid && order.notes.uid !== uid) {
      return res.status(400).json({
        success: false,
        message: "Order user mismatch",
      });
    }

    if (
      order.notes?.plan &&
      normalizePlanKey(order.notes.plan) !== normalizedPlan
    ) {
      return res.status(400).json({
        success: false,
        message: "Order plan mismatch",
      });
    }

    const userPlan = await persistUserPlan(uid, normalizedPlan);
    const propertiesAdded = await Property.countDocuments({ uid });

    // record the payment so the same paymentId cannot be accepted again
    await Payment.create({
      razorpayPaymentId: paymentId,
      razorpayOrderId: orderId,
      amount: order.amount,
      user: uid,
      plan: normalizedPlan,
    });

    res.status(200).json({
      success: true,
      message: `${selectedPlan.name} plan activated successfully.`,
      payment: {
        orderId,
        paymentId,
      },
      user: {
        uid: userPlan.uid,
        plan: userPlan.plan,
      },
      plan: selectedPlan,
      usage: {
        propertiesAdded,
        propertiesAllowed: selectedPlan.propertyLimit,
        propertiesRemaining: Math.max(
          selectedPlan.propertyLimit - propertiesAdded,
          0,
        ),
      },
    });
  } catch (error) {
    // console.error("Error verifying Razorpay payment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify payment",
      error: error.message,
    });
  }
});

router.post("/create", async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(400).json({
        success: false,
        message: "Razorpay not configured",
      });
    }

    const { name, description, amount, period, interval } = req.body;

    const razorpayPlan = await razorpay.plans.create({
      period: period || "monthly",
      interval: interval || 1,
      item: {
        name,
        description,
        amount,
        currency: "INR",
      },
    });

    res.json({
      success: true,
      message: "Razorpay plan created successfully",
      plan: razorpayPlan,
    });
  } catch (error) {
    // console.error("Error creating Razorpay plan:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create Razorpay plan",
      error: error.message,
    });
  }
});

module.exports = router;
