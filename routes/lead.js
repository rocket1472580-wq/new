const express = require("express");
const router = express.Router();
const Lead = require("../models/Lead");
const Property = require("../models/Property");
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

router.post("/", async (req, res) => {
  try {
    const {
      propertyId,
      customerName,
      customerPhone,
      customerEmail = "",
      message = "",
      source = "homepage",
    } = req.body;

    if (!propertyId || !customerName || !customerPhone) {
      return res.status(400).json({
        success: false,
        message: "propertyId, customerName and customerPhone are required",
      });
    }

    const property = await Property.findById(propertyId);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (
      property.approvalStatus !== "approved" ||
      property.showOnHomepage !== true
    ) {
      return res.status(400).json({
        success: false,
        message: "This property is not available for public enquiries",
      });
    }

    const lead = await Lead.create({
      propertyId: property._id,
      propertyOwnerUid: property.uid,
      customerName: String(customerName).trim(),
      customerPhone: String(customerPhone).trim(),
      customerEmail: String(customerEmail || "")
        .trim()
        .toLowerCase(),
      message: String(message || "").trim(),
      source: String(source || "homepage").trim(),
      status: "new",
    });

    res.status(201).json({
      success: true,
      message: "Lead submitted successfully",
      lead: {
        _id: lead._id,
        status: lead.status,
        createdAt: lead.createdAt,
      },
    });
  } catch (error) {
    // console.error("Error creating lead:", error);
    res.status(500).json({
      success: false,
      message: "Error creating lead",
      error: error.message,
    });
  }
});

router.get("/owner/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    const leads = await Lead.find({ propertyOwnerUid: uid }).sort({
      createdAt: -1,
    });
    const propertyIds = [
      ...new Set(leads.map((lead) => String(lead.propertyId))),
    ];
    const properties = await Property.find(
      { _id: { $in: propertyIds } },
      "_id title approvalStatus showOnHomepage",
    );
    const propertyMap = new Map(properties.map((p) => [String(p._id), p]));

    const response = leads.map((lead) => {
      const prop = propertyMap.get(String(lead.propertyId));
      return {
        _id: lead._id,
        propertyId: lead.propertyId,
        propertyTitle: prop?.title || "Untitled Property",
        propertyApprovalStatus: prop?.approvalStatus || "pending",
        showOnHomepage:
          typeof prop?.showOnHomepage === "boolean"
            ? prop.showOnHomepage
            : true,
        customerName: lead.customerName,
        customerPhone: lead.customerPhone,
        customerEmail: lead.customerEmail || "",
        message: lead.message || "",
        status: lead.status || "new",
        source: lead.source || "homepage",
        createdAt: lead.createdAt,
        updatedAt: lead.updatedAt,
      };
    });

    const counts = response.reduce(
      (acc, lead) => {
        acc.total += 1;
        if (lead.status === "new") acc.new += 1;
        if (lead.status === "contacted") acc.contacted += 1;
        if (lead.status === "closed") acc.closed += 1;
        return acc;
      },
      { total: 0, new: 0, contacted: 0, closed: 0 },
    );

    res.status(200).json({
      success: true,
      leads: response,
      counts,
    });
  } catch (error) {
    // console.error("Error fetching owner leads:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching leads",
      error: error.message,
    });
  }
});

router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { uid, status } = req.body;
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }
    const normalizedStatus = String(status || "")
      .trim()
      .toLowerCase();
    if (!["new", "contacted", "closed"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid lead status",
      });
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found",
      });
    }
    if (lead.propertyOwnerUid !== uid) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own leads",
      });
    }

    lead.status = normalizedStatus;
    lead.updatedAt = new Date();
    await lead.save();

    res.status(200).json({
      success: true,
      message: "Lead status updated",
      lead: {
        _id: lead._id,
        status: lead.status,
        updatedAt: lead.updatedAt,
      },
    });
  } catch (error) {
    // console.error("Error updating lead status:", error);
    res.status(500).json({
      success: false,
      message: "Error updating lead status",
      error: error.message,
    });
  }
});

router.get("/admin/all", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const leads = await Lead.find({}).sort({ createdAt: -1 });
    const propertyIds = [
      ...new Set(leads.map((lead) => String(lead.propertyId))),
    ];
    const properties = await Property.find(
      { _id: { $in: propertyIds } },
      "_id title uid",
    );
    const propertyMap = new Map(properties.map((p) => [String(p._id), p]));

    const owners = await User.find(
      { uid: { $in: [...new Set(properties.map((p) => p.uid))] } },
      "uid fullname email phone",
    );
    const ownerMap = new Map(owners.map((u) => [u.uid, u]));

    const response = leads.map((lead) => {
      const property = propertyMap.get(String(lead.propertyId));
      const owner = ownerMap.get(property?.uid);
      return {
        _id: lead._id,
        propertyId: lead.propertyId,
        propertyTitle: property?.title || "Untitled Property",
        propertyOwner: owner
          ? {
              uid: owner.uid,
              fullname: owner.fullname,
              email: owner.email,
              phone: owner.phone,
            }
          : null,
        customerName: lead.customerName,
        customerPhone: lead.customerPhone,
        customerEmail: lead.customerEmail || "",
        message: lead.message || "",
        status: lead.status || "new",
        source: lead.source || "homepage",
        createdAt: lead.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      leads: response,
    });
  } catch (error) {
    // console.error("Error fetching admin leads:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching leads",
      error: error.message,
    });
  }
});

module.exports = router;
