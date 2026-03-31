const express = require("express");
const router = express.Router();
const Property = require("../models/Property");
const Lead = require("../models/Lead");
const User = require("../models/User");
const UserPlan = require("../models/UserPlan");
const PropertyDeleteRequest = require("../models/PropertyDeleteRequest");
const {
  normalizePlanKey,
  getPlanConfig,
} = require("../utils/subscriptionPlans");
const { uploadBuffer, resolveBlobUrl } = require("../utils/vercelBlob");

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

async function toPropertyResponse(p) {
  const storedPath = p.imagePath || p.imageUrl || null;
  const storedHost = p.imageHost || null;
  const storedAccess = p.imageAccess || "public";
  const obj = {
    _id: p._id,
    uid: p.uid,
    title: p.title,
    description: p.description,
    details: p.details || null,
    approvalStatus: p.approvalStatus || "pending",
    reviewNote: p.reviewNote || "",
    reviewedByUid: p.reviewedByUid || null,
    reviewedAt: p.reviewedAt || null,
    showOnHomepage:
      typeof p.showOnHomepage === "boolean" ? p.showOnHomepage : true,
    createdAt: p.createdAt,
    imagePath: storedPath,
    imageHost: storedHost,
    imageAccess: storedAccess,
  };
  const imageUrl = await resolveBlobUrl(storedPath, {
    host: storedHost,
    access: storedAccess,
  });
  if (imageUrl) obj.imageUrl = imageUrl;
  return obj;
}

function toDeleteRequestResponse(row) {
  return {
    _id: row._id,
    uid: row.uid,
    propertyId: row.propertyId,
    propertyTitle: row.propertyTitle || "",
    reason: row.reason || "",
    status: row.status || "pending",
    adminNote: row.adminNote || "",
    reviewedByUid: row.reviewedByUid || null,
    reviewedAt: row.reviewedAt || null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

router.get("/public", async (req, res) => {
  try {
    const props = await Property.find({
      approvalStatus: "approved",
      showOnHomepage: true,
    }).sort({ createdAt: -1 });

    const response = await Promise.all(props.map((p) => toPropertyResponse(p)));
    res.status(200).json({
      success: true,
      properties: response,
    });
  } catch (error) {
    // console.error("Error fetching public properties:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching public properties",
      error: error.message,
    });
  }
});

router.get("/admin/all", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const statusFilter = String(req.query.status || "")
      .trim()
      .toLowerCase();
    const validStatus = ["pending", "approved", "rejected"];
    const filter = {};
    if (validStatus.includes(statusFilter)) {
      filter.approvalStatus = statusFilter;
    }

    const props = await Property.find(filter).sort({ createdAt: -1 });
    const owners = await User.find(
      { uid: { $in: [...new Set(props.map((p) => p.uid))] } },
      "uid fullname email phone",
    );
    const ownerMap = new Map(owners.map((u) => [u.uid, u]));

    const response = await Promise.all(
      props.map(async (p) => {
        const payload = await toPropertyResponse(p);
        const owner = ownerMap.get(p.uid);
        if (owner) {
          payload.owner = {
            uid: owner.uid,
            fullname: owner.fullname,
            email: owner.email,
            phone: owner.phone,
          };
        }
        return payload;
      }),
    );

    res.status(200).json({
      success: true,
      properties: response,
    });
  } catch (error) {
    // console.error("Error fetching admin properties:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching admin properties",
      error: error.message,
    });
  }
});

router.patch("/:id/review", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const { status, reviewNote = "" } = req.body;
    const normalizedStatus = String(status || "").toLowerCase();
    if (!["approved", "rejected", "pending"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review status",
      });
    }

    const property = await Property.findById(id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    property.approvalStatus = normalizedStatus;
    property.reviewNote = String(reviewNote || "").trim();
    property.reviewedByUid = admin.uid;
    property.reviewedAt = new Date();
    await property.save();

    const payload = await toPropertyResponse(property);
    res.status(200).json({
      success: true,
      message: `Property ${normalizedStatus} successfully`,
      property: payload,
    });
  } catch (error) {
    // console.error("Error reviewing property:", error);
    res.status(500).json({
      success: false,
      message: "Error reviewing property",
      error: error.message,
    });
  }
});

router.patch("/:id/homepage-toggle", async (req, res) => {
  try {
    const { id } = req.params;
    const { uid, showOnHomepage } = req.body;
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    const property = await Property.findById(id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }
    if (property.uid !== uid) {
      return res.status(403).json({
        success: false,
        message: "You can only modify your own property",
      });
    }

    property.showOnHomepage = Boolean(showOnHomepage);
    await property.save();

    res.status(200).json({
      success: true,
      message: property.showOnHomepage
        ? "Property will be shown on homepage"
        : "Property hidden from homepage",
      property: await toPropertyResponse(property),
    });
  } catch (error) {
    // console.error("Error toggling property homepage visibility:", error);
    res.status(500).json({
      success: false,
      message: "Error updating homepage visibility",
      error: error.message,
    });
  }
});

router.patch("/:id/admin-homepage-toggle", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const { showOnHomepage } = req.body;

    const property = await Property.findById(id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    if (property.approvalStatus !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved properties can be featured",
      });
    }

    property.showOnHomepage = Boolean(showOnHomepage);
    property.reviewedByUid = admin.uid;
    property.reviewedAt = new Date();
    await property.save();

    res.status(200).json({
      success: true,
      message: property.showOnHomepage
        ? "Property marked as featured"
        : "Property removed from featured list",
      property: await toPropertyResponse(property),
    });
  } catch (error) {
    // console.error("Error updating featured property toggle:", error);
    res.status(500).json({
      success: false,
      message: "Error updating featured property toggle",
      error: error.message,
    });
  }
});

router.post("/:id/delete-request", async (req, res) => {
  try {
    const { id } = req.params;
    const { uid, reason = "" } = req.body;
    if (!uid) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    const property = await Property.findById(id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }
    if (property.uid !== uid) {
      return res.status(403).json({
        success: false,
        message: "You can only request deletion for your own property",
      });
    }

    const existingPending = await PropertyDeleteRequest.findOne({
      uid,
      propertyId: property._id,
      status: "pending",
    });
    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: "A delete request is already pending for this listing",
      });
    }

    const request = await PropertyDeleteRequest.create({
      uid,
      propertyId: property._id,
      propertyTitle: property.title || "",
      reason: String(reason || "")
        .trim()
        .slice(0, 1000),
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Delete request submitted to admin",
      request: toDeleteRequestResponse(request),
    });
  } catch (error) {
    // console.error("Error creating property delete request:", error);
    res.status(500).json({
      success: false,
      message: "Error creating delete request",
      error: error.message,
    });
  }
});

router.get("/delete-requests/user/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    const requests = await PropertyDeleteRequest.find({ uid }).sort({
      createdAt: -1,
    });

    const propertyIds = [
      ...new Set(requests.map((row) => String(row.propertyId)).filter(Boolean)),
    ];
    const properties = await Property.find(
      { _id: { $in: propertyIds } },
      "_id title",
    );
    const propertyMap = new Map(properties.map((p) => [String(p._id), p]));

    const response = requests.map((row) => {
      const payload = toDeleteRequestResponse(row);
      const property = propertyMap.get(String(row.propertyId));
      if (property && !payload.propertyTitle) {
        payload.propertyTitle = property.title || "";
      }
      return payload;
    });

    res.status(200).json({
      success: true,
      requests: response,
    });
  } catch (error) {
    // console.error("Error fetching user delete requests:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching delete requests",
      error: error.message,
    });
  }
});

router.get("/delete-requests/admin/all", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const requests = await PropertyDeleteRequest.find({}).sort({
      createdAt: -1,
    });
    const ownerUids = [...new Set(requests.map((row) => row.uid))];
    const owners = await User.find(
      { uid: { $in: ownerUids } },
      "uid fullname email phone",
    );
    const ownerMap = new Map(owners.map((owner) => [owner.uid, owner]));

    const response = requests.map((row) => {
      const payload = toDeleteRequestResponse(row);
      const owner = ownerMap.get(row.uid);
      payload.user = owner
        ? {
            uid: owner.uid,
            fullname: owner.fullname || "",
            email: owner.email || "",
            phone: owner.phone || "",
          }
        : null;
      return payload;
    });

    res.status(200).json({
      success: true,
      requests: response,
    });
  } catch (error) {
    // console.error("Error fetching admin delete requests:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching delete requests",
      error: error.message,
    });
  }
});

router.patch("/delete-requests/:requestId/review", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { requestId } = req.params;
    const { status, adminNote = "" } = req.body;
    const normalizedStatus = String(status || "").toLowerCase();
    if (!["approved", "rejected"].includes(normalizedStatus)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delete request status",
      });
    }

    const request = await PropertyDeleteRequest.findById(requestId);
    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Delete request not found",
      });
    }
    if (request.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: "This delete request has already been reviewed",
      });
    }

    request.status = normalizedStatus;
    request.adminNote = String(adminNote || "")
      .trim()
      .slice(0, 1000);
    request.reviewedByUid = admin.uid;
    request.reviewedAt = new Date();

    if (normalizedStatus === "approved") {
      const property = await Property.findById(request.propertyId);
      if (property) {
        await Promise.all([
          Property.deleteOne({ _id: property._id }),
          Lead.deleteMany({ propertyId: property._id }),
        ]);
      }
    }

    await PropertyDeleteRequest.deleteOne({ _id: request._id });

    res.status(200).json({
      success: true,
      message:
        normalizedStatus === "approved"
          ? "Delete request approved. Listing and request removed."
          : "Delete request rejected and request removed.",
    });
  } catch (error) {
    // console.error("Error reviewing property delete request:", error);
    res.status(500).json({
      success: false,
      message: "Error reviewing delete request",
      error: error.message,
    });
  }
});

// Create property
router.post("/", async (req, res) => {
  try {
    const { uid, title, description, imageBase64, details } = req.body;
    if (!uid || !title) {
      return res
        .status(400)
        .json({ success: false, message: "Missing fields" });
    }

    const [user, userPlan] = await Promise.all([
      User.findOne({ uid }, "uid plan"),
      UserPlan.findOne({ uid }, "uid plan"),
    ]);

    const normalizedPlan = normalizePlanKey(userPlan?.plan || user?.plan);
    const plan = getPlanConfig(normalizedPlan);
    const currentCount = await Property.countDocuments({ uid });

    if (currentCount >= plan.propertyLimit) {
      return res.status(403).json({
        success: false,
        code: "PLAN_PROPERTY_LIMIT_REACHED",
        message: `Property limit reached for ${plan.name} plan (${plan.propertyLimit}). Please upgrade your plan.`,
        plan,
        usage: {
          propertiesAdded: currentCount,
          propertiesAllowed: plan.propertyLimit,
          propertiesRemaining: 0,
        },
      });
    }

    const prop = new Property({
      uid,
      title,
      description,
      details,
      approvalStatus: "pending",
      reviewNote: "",
      reviewedByUid: null,
      reviewedAt: null,
      showOnHomepage: true,
    });

    if (imageBase64) {
      const matches = imageBase64.match(/^data:(.+);base64,(.+)$/);
      if (matches) {
        try {
          const buffer = Buffer.from(matches[2], "base64");
          const uploadResult = await uploadBuffer(buffer, matches[1]);
          prop.imagePath = uploadResult.pathname;
          prop.imageHost = uploadResult.host;
          prop.imageAccess = uploadResult.access || "public";
        } catch (uploadError) {
          return res.status(500).json({
            success: false,
            message: `Image upload failed: ${uploadError.message}`,
          });
        }
      }
    }

    await prop.save();
    const payload = await toPropertyResponse(prop);

    const updatedCount = currentCount + 1;
    res.status(201).json({
      success: true,
      message: "Property submitted and pending admin approval",
      property: payload,
      plan,
      usage: {
        propertiesAdded: updatedCount,
        propertiesAllowed: plan.propertyLimit,
        propertiesRemaining: Math.max(plan.propertyLimit - updatedCount, 0),
      },
    });
  } catch (error) {
    // console.error("Error creating property:", error);
    res.status(500).json({
      success: false,
      message: "Error creating property",
      error: error.message,
    });
  }
});

// Get all properties for a user
router.get("/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    const props = await Property.find({ uid }).sort({ createdAt: -1 });
    const [user, userPlan] = await Promise.all([
      User.findOne({ uid }, "uid plan"),
      UserPlan.findOne({ uid }, "uid plan"),
    ]);
    const normalizedPlan = normalizePlanKey(userPlan?.plan || user?.plan);
    const plan = getPlanConfig(normalizedPlan);
    const leadAgg = await Lead.aggregate([
      { $match: { propertyOwnerUid: uid } },
      {
        $group: {
          _id: "$propertyId",
          total: { $sum: 1 },
          newCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "new"] }, 1, 0],
            },
          },
        },
      },
    ]);
    const leadMap = new Map(
      leadAgg.map((row) => [
        String(row._id),
        { total: row.total, newCount: row.newCount },
      ]),
    );

    const response = await Promise.all(
      props.map(async (p) => {
        const payload = await toPropertyResponse(p);
        const counts = leadMap.get(String(p._id)) || { total: 0, newCount: 0 };
        payload.leadsReceived = counts.total;
        payload.newLeads = counts.newCount;
        return payload;
      }),
    );
    const leadsReceivedCount = response.reduce(
      (sum, p) => sum + (Number(p.leadsReceived) || 0),
      0,
    );
    res.status(200).json({
      success: true,
      properties: response,
      plan,
      usage: {
        propertiesAdded: response.length,
        propertiesAllowed: plan.propertyLimit,
        propertiesRemaining: Math.max(plan.propertyLimit - response.length, 0),
      },
      leadsReceivedCount,
    });
  } catch (error) {
    // console.error("Error fetching properties:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching properties",
      error: error.message,
    });
  }
});

// Delete property
router.delete("/:id", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { id } = req.params;
    const property = await Property.findById(id);
    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    await Promise.all([
      Property.deleteOne({ _id: property._id }),
      Lead.deleteMany({ propertyId: property._id }),
      PropertyDeleteRequest.updateMany(
        { propertyId: property._id, status: "pending" },
        {
          status: "approved",
          adminNote: "Property deleted by admin.",
          reviewedByUid: admin.uid,
          reviewedAt: new Date(),
        },
      ),
    ]);

    res.status(200).json({ success: true, message: "Property deleted" });
  } catch (error) {
    // console.error("Error deleting property:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting property",
      error: error.message,
    });
  }
});

module.exports = router;
