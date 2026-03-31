const express = require("express");
const router = express.Router();

const HelpQuery = require("../models/HelpQuery");
const User = require("../models/User");

async function requireAdmin(req, res) {
  const adminUid =
    req.body?.adminUid || req.query?.adminUid || req.headers["x-admin-uid"];
  if (!adminUid) {
    res.status(401).json({
      success: false,
      message: "Admin authentication required",
    });
    return null;
  }

  const admin = await User.findOne(
    { uid: adminUid, role: "admin" },
    "uid role",
  );
  if (!admin) {
    res.status(403).json({
      success: false,
      message: "Only admin can perform this action",
    });
    return null;
  }

  return admin;
}

function buildQueryToken() {
  const timePart = Date.now().toString(36).toUpperCase();
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `QRY-${timePart}-${randomPart}`;
}

function toHelpQueryResponse(query) {
  return {
    _id: query._id,
    uid: query.uid,
    queryToken: query.queryToken,
    subject: query.subject,
    message: query.message,
    status: query.status || "open",
    adminResponse: query.adminResponse || "",
    reviewedByUid: query.reviewedByUid || null,
    reviewedAt: query.reviewedAt || null,
    createdAt: query.createdAt,
    updatedAt: query.updatedAt,
  };
}

router.post("/query", async (req, res) => {
  try {
    const { uid, subject, message } = req.body;
    if (!uid || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "uid, subject and message are required",
      });
    }

    const user = await User.findOne({ uid }, "uid role");
    if (!user || user.role !== "user") {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let queryToken = buildQueryToken();
    // Retry token generation if a collision happens.
    for (let i = 0; i < 3; i += 1) {
      const existing = await HelpQuery.findOne({ queryToken }, "_id");
      if (!existing) break;
      queryToken = buildQueryToken();
    }

    const helpQuery = await HelpQuery.create({
      uid,
      queryToken,
      subject: String(subject).trim().slice(0, 150),
      message: String(message).trim().slice(0, 2000),
      status: "open",
      adminResponse: "",
    });

    res.status(201).json({
      success: true,
      message: "Help query submitted successfully",
      query: toHelpQueryResponse(helpQuery),
    });
  } catch (error) {
    // console.error("Error creating help query:", error);
    res.status(500).json({
      success: false,
      message: "Error creating help query",
      error: error.message,
    });
  }
});

router.get("/user/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    const queries = await HelpQuery.find({ uid }).sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      queries: queries.map((query) => toHelpQueryResponse(query)),
    });
  } catch (error) {
    // console.error("Error fetching user help queries:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching help queries",
      error: error.message,
    });
  }
});

router.get("/admin/all", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const queries = await HelpQuery.find({}).sort({ createdAt: -1 });
    const ownerUids = [...new Set(queries.map((item) => item.uid))];
    const owners = await User.find(
      { uid: { $in: ownerUids } },
      "uid fullname email phone",
    );
    const ownerMap = new Map(owners.map((owner) => [owner.uid, owner]));

    const response = queries.map((query) => {
      const row = toHelpQueryResponse(query);
      const owner = ownerMap.get(query.uid);
      row.user = owner
        ? {
            uid: owner.uid,
            fullname: owner.fullname || "",
            email: owner.email || "",
            phone: owner.phone || "",
          }
        : null;
      return row;
    });

    res.status(200).json({
      success: true,
      queries: response,
    });
  } catch (error) {
    // console.error("Error fetching admin help queries:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching help queries",
      error: error.message,
    });
  }
});

router.patch("/admin/:id", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const { status, adminResponse = "" } = req.body;
    const normalizedStatus = String(status || "").toLowerCase();
    if (!["open", "in_progress", "resolved"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid query status",
      });
    }

    const query = await HelpQuery.findById(id);
    if (!query) {
      return res.status(404).json({
        success: false,
        message: "Help query not found",
      });
    }

    if (normalizedStatus === "resolved") {
      const removed = await HelpQuery.findByIdAndDelete(id);
      if (!removed) {
        return res.status(404).json({
          success: false,
          message: "Help query not found",
        });
      }
      return res.status(200).json({
        success: true,
        message: "Help query resolved and token removed",
      });
    }

    query.status = normalizedStatus;
    query.adminResponse = String(adminResponse || "")
      .trim()
      .slice(0, 3000);
    query.reviewedByUid = admin.uid;
    query.reviewedAt = new Date();
    await query.save();

    res.status(200).json({
      success: true,
      message: "Help query updated successfully",
      query: toHelpQueryResponse(query),
    });
  } catch (error) {
    // console.error("Error updating help query:", error);
    res.status(500).json({
      success: false,
      message: "Error updating help query",
      error: error.message,
    });
  }
});

module.exports = router;
