const express = require("express");
const router = express.Router();
const crypto = require("crypto");
const User = require("../models/User");
const Property = require("../models/Property");
const UserPlan = require("../models/UserPlan");
const Lead = require("../models/Lead");
const UserAccount = require("../models/UserAccount");
const HelpQuery = require("../models/HelpQuery");
const PropertyDeleteRequest = require("../models/PropertyDeleteRequest");
require("dotenv").config();
const multer = require("multer");
const upload = multer(); // memory storage
const {
  uploadBuffer,
  toPublicUrl,
  resolveBlobUrl,
} = require("../utils/vercelBlob");
const {
  normalizePlanKey,
  getPlanConfig,
} = require("../utils/subscriptionPlans");

// Admin-created user count tracker
let adminCreatedUsersCount = 0;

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

async function resolveUserPhotoUrl(user) {
  return (
    (await resolveBlobUrl(user.photoPath, {
      host: user.photoHost,
      access: user.photoAccess || "public",
    })) ||
    toPublicUrl(user.photoURL) ||
    user.photoURL ||
    null
  );
}

function toPathIfUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.pathname.replace(/^\/+/, "");
  } catch (error) {
    return String(value).replace(/^\/+/, "");
  }
}

function toHostIfUrl(value) {
  if (!value) return null;
  try {
    const parsed = new URL(value);
    return parsed.origin;
  } catch (error) {
    return null;
  }
}

function getPasswordStrengthError(password) {
  const value = String(password || "");
  if (value.length < 8) return "Password must be at least 8 characters";
  if (!/[A-Z]/.test(value))
    return "Password must include at least one uppercase letter";
  if (!/[a-z]/.test(value))
    return "Password must include at least one lowercase letter";
  if (!/[0-9]/.test(value)) return "Password must include at least one digit";
  if (!/[^A-Za-z0-9]/.test(value))
    return "Password must include at least one special character";
  return "";
}

function fallbackName(email, providedName) {
  const normalizedProvidedName = String(providedName || "").trim();
  if (normalizedProvidedName) return normalizedProvidedName;
  const emailValue = String(email || "").trim();
  if (!emailValue.includes("@")) return "User";
  const localPart = emailValue.split("@")[0].replace(/[._-]+/g, " ").trim();
  if (!localPart) return "User";
  return localPart
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

function fallbackPhone(uid, providedPhone) {
  const normalizedPhone = String(providedPhone || "").trim();
  if (normalizedPhone) return normalizedPhone;
  const uidDigits = String(uid || "").replace(/\D/g, "").slice(-10);
  return uidDigits.padStart(10, "0");
}

async function serializeUser(user) {
  return {
    uid: user.uid,
    fullname: user.fullname,
    email: user.email,
    phone: user.phone,
    role: user.role,
    phoneVerified: user.phoneVerified,
    plan: user.plan,
    createdAt: user.createdAt,
    photoURL: await resolveUserPhotoUrl(user),
  };
}

// Sync Firebase-auth user into MongoDB user collection.
// This endpoint supports Google sign-in and Firebase email sign-up flows.
router.post("/firebase-sync", async (req, res) => {
  try {
    const uid = String(req.body?.uid || "").trim();
    const email = String(req.body?.email || "")
      .trim()
      .toLowerCase();
    const fullname = String(req.body?.fullname || "").trim();
    const phone = String(req.body?.phone || "").trim();
    const photoURL = String(req.body?.photoURL || "").trim();

    if (!uid || !email) {
      return res.status(400).json({
        success: false,
        message: "uid and email are required",
      });
    }

    let user = await User.findOne({ uid });
    let matchedByEmail = false;
    if (!user) {
      user = await User.findOne({ email });
      matchedByEmail = !!user;
    }

    const created = !user;

    if (!user) {
      user = new User({
        uid,
        fullname: fallbackName(email, fullname),
        email,
        phone: fallbackPhone(uid, phone),
        password: `firebase_${crypto.randomUUID()}`,
        role: "user",
        phoneVerified: true,
        plan: "basic",
      });
    } else {
      if (email && user.email !== email) {
        const emailInUse = await User.findOne({
          email,
          uid: { $ne: user.uid },
        });
        if (emailInUse) {
          return res.status(409).json({
            success: false,
            message: "Email is already used by another account",
          });
        }
        user.email = email;
      }
      if (fullname) user.fullname = fullname;
      if (phone) user.phone = phone;
      if (!user.fullname) user.fullname = fallbackName(email, fullname);
      if (!user.phone) user.phone = fallbackPhone(uid, phone);
      if (!user.password) user.password = `firebase_${crypto.randomUUID()}`;
      if (!user.role) user.role = "user";
      if (!user.plan) user.plan = "basic";
      user.phoneVerified = true;
    }

    if (photoURL) {
      user.photoURL = photoURL;
    }

    await user.save();

    return res.status(200).json({
      success: true,
      message: created
        ? "Firebase user synced and account created"
        : matchedByEmail
          ? "Firebase user synced to existing account"
          : "Firebase user synced",
      user: await serializeUser(user),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error syncing Firebase user",
      error: error.message,
    });
  }
});

// User registration endpoint
router.post("/register", async (req, res) => {
  try {
    const { fullname, phone, email, password } = req.body;
    const normalizedFullname = String(fullname || "").trim();
    const normalizedPhone = String(phone || "").trim();
    const normalizedEmail = String(email || "")
      .trim()
      .toLowerCase();

    // Validate input
    if (!normalizedFullname || !normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    const passwordError = getPasswordStrengthError(password);
    if (passwordError) {
      return res.status(400).json({
        success: false,
        message: passwordError,
      });
    }

    // Check if user already exists
    const existingQuery = [{ email: normalizedEmail }];
    if (normalizedPhone) {
      existingQuery.push({ phone: normalizedPhone });
    }
    const existingUser = await User.findOne({ $or: existingQuery });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email or phone already registered",
      });
    }

    // Create new user (not verified initially)
    const uid = crypto.randomUUID();
    const newUser = new User({
      uid,
      fullname: normalizedFullname,
      email: normalizedEmail,
      phone: fallbackPhone(uid, normalizedPhone),
      password,
      role: "user",
      phoneVerified: true,
    });

    await newUser.save();

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        uid,
        fullname: normalizedFullname,
        email: normalizedEmail,
        phone: newUser.phone,
        role: "user",
        phoneVerified: true,
        photoURL: null,
      },
    });
  } catch (error) {
    // console.error("Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Error registering user",
      error: error.message,
    });
  }
});

// User login endpoint
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Simple password check (in production, use bcrypt)
    if (user.password !== password) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        uid: user.uid,
        fullname: user.fullname,
        email: user.email,
        phone: user.phone,
        role: user.role,
        phoneVerified: user.phoneVerified,
        plan: user.plan,
        createdAt: user.createdAt,
        photoURL: await resolveUserPhotoUrl(user),
      },
    });
  } catch (error) {
    // console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Error during login",
      error: error.message,
    });
  }
});

// Admin login endpoint
router.post("/admin-login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // Check against admin users in database
    const adminUser = await User.findOne({ email, role: "admin" });

    if (!adminUser || adminUser.password !== password) {
      return res.status(401).json({
        success: false,
        message: "Invalid admin credentials",
      });
    }

    res.status(200).json({
      success: true,
      message: "Admin login successful",
      user: {
        uid: adminUser.uid,
        email: adminUser.email,
        fullname: adminUser.fullname,
        role: "admin",
      },
    });
  } catch (error) {
    // console.error("Admin login error:", error);
    res.status(500).json({
      success: false,
      message: "Error during admin login",
      error: error.message,
    });
  }
});

// Create initial admin account endpoint
router.post("/create-initial-admin", async (req, res) => {
  try {
    const { fullname, email, password } = req.body;

    if (!fullname || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    // Check if admin already exists
    const existingAdmin = await User.findOne({ role: "admin" });
    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: "Admin account already exists",
      });
    }

    // Check if email exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email already registered",
      });
    }

    // Create admin account
    const uid = crypto.randomUUID();
    const adminUser = new User({
      uid,
      fullname,
      email,
      phone: "0000000000", // Placeholder for admin
      password,
      role: "admin",
      phoneVerified: true,
    });

    await adminUser.save();

    res.status(201).json({
      success: true,
      message: "Admin account created successfully",
      user: {
        uid,
        fullname,
        email,
        role: "admin",
      },
    });
  } catch (error) {
    // console.error("Admin creation error:", error);
    res.status(500).json({
      success: false,
      message: "Error creating admin account",
      error: error.message,
    });
  }
});

// Admin creates user account (without phone verification)
router.post("/admin-create-user", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { fullname, phone, email, password } = req.body;

    // Validate input
    if (!fullname || !phone || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ $or: [{ email }, { phone }] });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "Email or phone already registered",
      });
    }

    // Create user account with user role only
    const uid = crypto.randomUUID();
    const newUser = new User({
      uid,
      fullname,
      email,
      phone,
      password,
      role: "user",
      phoneVerified: true, // No verification needed for admin-created accounts
    });

    await newUser.save();
    adminCreatedUsersCount++;

    res.status(201).json({
      success: true,
      message: "User account created successfully",
      user: {
        uid,
        fullname,
        email,
        phone,
        role: "user",
        phoneVerified: true,
      },
    });
  } catch (error) {
    // console.error("Admin create user error:", error);
    res.status(500).json({
      success: false,
      message: "Error creating user account",
      error: error.message,
    });
  }
});

// Get all users (for admin dashboard)
router.get("/all-users", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    // Do not expose admin accounts in manage users listing.
    const [users, userPlans] = await Promise.all([
      User.find({ role: "user" }, "-password"),
      UserPlan.find({}, "uid plan"),
    ]);

    const planMap = new Map(
      userPlans.map((planRow) => [planRow.uid, normalizePlanKey(planRow.plan)]),
    );
    const enrichedUsers = users.map((userDoc) => {
      const user = userDoc.toObject();
      const effectivePlan = normalizePlanKey(
        planMap.get(user.uid) || user.plan,
      );
      return {
        ...user,
        plan: effectivePlan,
        planDetails: getPlanConfig(effectivePlan),
      };
    });

    res.status(200).json({
      success: true,
      users: enrichedUsers,
    });
  } catch (error) {
    // console.error("Error fetching users:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching users",
      error: error.message,
    });
  }
});

// Delete user (for admin)
router.delete("/delete-user/:userId", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const { userId } = req.params;

    const user = await User.findById(userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.role === "admin") {
      return res.status(400).json({
        success: false,
        message: "Admin account cannot be suspended from this action",
      });
    }

    const properties = await Property.find({ uid: user.uid }, "_id");
    const propertyIds = properties.map((p) => p._id);

    await Promise.all([
      Property.deleteMany({ uid: user.uid }),
      Lead.deleteMany({
        $or: [
          { propertyOwnerUid: user.uid },
          propertyIds.length ? { propertyId: { $in: propertyIds } } : null,
        ].filter(Boolean),
      }),
      HelpQuery.deleteMany({ uid: user.uid }),
      PropertyDeleteRequest.deleteMany({ uid: user.uid }),
      UserPlan.deleteOne({ uid: user.uid }),
      UserAccount.deleteOne({ email: user.email }),
      User.findByIdAndDelete(userId),
    ]);

    res.status(200).json({
      success: true,
      message: "User suspended and all related data deleted successfully",
    });
  } catch (error) {
    // console.error("Error deleting user:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting user",
      error: error.message,
    });
  }
});

// Get statistics (for admin dashboard)
router.get("/statistics", async (req, res) => {
  try {
    const admin = await requireAdmin(req, res);
    if (!admin) return;

    const [
      totalUsers,
      verifiedUsers,
      totalProperties,
      pendingProperties,
      featuredProperties,
      totalLeads,
      newLeads,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      User.countDocuments({ role: "user", phoneVerified: true }),
      Property.countDocuments({}),
      Property.countDocuments({ approvalStatus: "pending" }),
      Property.countDocuments({
        approvalStatus: "approved",
        showOnHomepage: true,
      }),
      Lead.countDocuments({}),
      Lead.countDocuments({ status: "new" }),
    ]);

    res.status(200).json({
      success: true,
      stats: {
        totalUsers,
        verifiedUsers,
        unverifiedUsers: Math.max(totalUsers - verifiedUsers, 0),
        totalProperties,
        pendingProperties,
        featuredProperties,
        totalLeads,
        newLeads,
        adminCreatedUsers: adminCreatedUsersCount,
      },
    });
  } catch (error) {
    // console.error("Error fetching statistics:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching statistics",
    });
  }
});

// Get user profile endpoint
router.get("/profile/:uid", async (req, res) => {
  try {
    const { uid } = req.params;

    const user = await User.findOne({ uid }, "-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const payload = user.toObject();
    payload.photoURL = await resolveUserPhotoUrl(user);

    res.status(200).json({
      success: true,
      message: "User profile fetched",
      user: payload,
    });
  } catch (error) {
    // console.error("Error fetching user profile:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching user profile",
      error: error.message,
    });
  }
});

// Change password
router.post("/change-password", async (req, res) => {
  try {
    const { uid, currentPassword, newPassword } = req.body;

    const user = await User.findOne({ uid });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.password !== currentPassword) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    // console.error("Error changing password:", error);
    res.status(500).json({
      success: false,
      message: "Error changing password",
      error: error.message,
    });
  }
});

// Delete user account (for testing or account cleanup)
router.delete("/delete-account", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    const user = await User.findOneAndDelete({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Account deleted successfully",
    });
  } catch (error) {
    // console.error("Error deleting account:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting account",
      error: error.message,
    });
  }
});

// Delete all users (for development/testing only)
router.delete("/delete-all-users", async (req, res) => {
  try {
    const result = await User.deleteMany({ role: "user" });

    res.status(200).json({
      success: true,
      message: `${result.deletedCount} users deleted`,
    });
  } catch (error) {
    // console.error("Error deleting users:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting users",
      error: error.message,
    });
  }
});

// Logout endpoint
router.post("/logout", (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: "User logged out successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Error logging out",
      error: error.message,
    });
  }
});

// Update password endpoint
router.post("/update-password", async (req, res) => {
  try {
    const { uid, currentPassword, newPassword } = req.body;
    // console.log("[UPDATE-PASSWORD] Received request for UID:", uid);

    // Validate input
    if (!uid || !currentPassword || !newPassword) {
      // console.warn("[UPDATE-PASSWORD] Missing required fields");
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    if (newPassword.length < 6) {
      // console.warn("[UPDATE-PASSWORD] Password too short");
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    // Find user by UID
    // console.log("[UPDATE-PASSWORD] Searching for user with UID:", uid);
    const user = await User.findOne({ uid });
    if (!user) {
      // console.warn("[UPDATE-PASSWORD] User not found");
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // console.log("[UPDATE-PASSWORD] Found user:", user.email);

    // Verify current password
    if (user.password !== currentPassword) {
      // console.warn("[UPDATE-PASSWORD] Current password incorrect");
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // Update password
    // console.log("[UPDATE-PASSWORD] Updating password for user:", user.email);
    user.password = newPassword;
    const savedUser = await user.save();
    // console.log("[UPDATE-PASSWORD] Password saved successfully");

    res.status(200).json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    // console.error("[UPDATE-PASSWORD] Error updating password:", error);
    res.status(500).json({
      success: false,
      message: "Error updating password",
      error: error.message,
    });
  }
});

// GET user details by UID
router.get("/user/:uid", async (req, res) => {
  try {
    const { uid } = req.params;

    const user = await User.findOne({ uid }, "-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User details fetched successfully",
      user: {
        uid: user.uid,
        fullname: user.fullname,
        email: user.email,
        phone: user.phone,
        role: user.role,
        createdAt: user.createdAt,
        photoURL: await resolveUserPhotoUrl(user),
        plan: user.plan,
      },
    });
  } catch (error) {
    // console.error("Error fetching user:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching user details",
      error: error.message,
    });
  }
});

// PUT - Update user profile (RESTful approach)
router.put("/user/:uid", async (req, res) => {
  try {
    const { uid } = req.params;
    const { fullname, phone, photoURL, photoPath } = req.body;

    if (!uid) {
      return res.status(400).json({
        success: false,
        message: "User ID is required",
      });
    }

    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Update only provided fields
    if (fullname) user.fullname = fullname;
    if (phone) user.phone = phone;
    if (photoPath) {
      user.photoPath = toPathIfUrl(photoPath);
      user.photoHost = toHostIfUrl(photoPath) || user.photoHost;
    }
    if (photoURL && !photoPath) {
      user.photoPath = toPathIfUrl(photoURL);
      user.photoHost = toHostIfUrl(photoURL) || user.photoHost;
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "User profile updated successfully",
      user: {
        uid: user.uid,
        fullname: user.fullname,
        email: user.email,
        phone: user.phone,
        photoURL: await resolveUserPhotoUrl(user),
        role: user.role,
      },
    });
  } catch (error) {
    // console.error("Error updating user:", error);
    res.status(500).json({
      success: false,
      message: "Error updating user",
      error: error.message,
    });
  }
});

// PUT - Update password (RESTful approach)
router.put("/user/:uid/password", async (req, res) => {
  try {
    const { uid } = req.params;
    const { currentPassword, newPassword } = req.body;

    // Validate input
    if (!uid || !currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields (uid, currentPassword, newPassword)",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from current password",
      });
    }

    // Find user by UID
    const user = await User.findOne({ uid });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Verify current password
    if (user.password !== currentPassword) {
      return res.status(401).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    res.status(200).json({
      success: true,
      message: "Password updated successfully",
    });
  } catch (error) {
    // console.error("Error updating password:", error);
    res.status(500).json({
      success: false,
      message: "Error updating password",
      error: error.message,
    });
  }
});

// POST - Update profile (existing endpoint, kept for backward compatibility)
router.post(
  "/update-profile",
  upload.single("profileImage"),
  async (req, res) => {
    try {
      const { uid, fullname, phone, email } = req.body;
      /*
      console.log("[UPDATE-PROFILE] Received request:", {
        uid,
        fullname,
        phone,
        email,
        hasFile: !!req.file,
      });
      */

      // Validate input
      if (!uid) {
        console.warn("[UPDATE-PROFILE] Missing UID");
        return res.status(400).json({
          success: false,
          message: "User ID is required",
        });
      }

      // Find user by UID; create if this is a Firebase-only account not yet in MongoDB
      // console.log("[UPDATE-PROFILE] Searching for user with UID:", uid);
      let user = await User.findOne({ uid });

      const normalizedEmail = (email || "").trim().toLowerCase();

      if (!user) {
        const fallbackEmail = normalizedEmail || `${uid}@firebase.local`;
        const existingEmailUser = await User.findOne({ email: fallbackEmail });
        if (existingEmailUser && existingEmailUser.uid !== uid) {
          return res.status(409).json({
            success: false,
            message: "Email is already used by another account",
          });
        }

        user = new User({
          uid,
          fullname: (fullname || "User").trim(),
          email: fallbackEmail,
          phone: (phone || "0000000000").trim(),
          // Placeholder for Firebase-auth users; password login is not used for them.
          password: `firebase_${crypto.randomUUID()}`,
          role: "user",
          phoneVerified: true,
          plan: "basic",
        });
      } else if (normalizedEmail && user.email !== normalizedEmail) {
        const existingEmailUser = await User.findOne({
          email: normalizedEmail,
          uid: { $ne: uid },
        });
        if (existingEmailUser) {
          return res.status(409).json({
            success: false,
            message: "Email is already used by another account",
          });
        }
        user.email = normalizedEmail;
      }

      // console.log("[UPDATE-PROFILE] Found user:", user.email);

      // Update user data
      if (fullname) {
        // console.log(
        //   "[UPDATE-PROFILE] Updating fullname from",
        //   user.fullname,
        //   "to",
        //   fullname,
        // );
        user.fullname = fullname;
      }
      if (phone) {
        // console.log(
        //   "[UPDATE-PROFILE] Updating phone from",
        //   user.phone,
        //   "to",
        //   phone,
        // );
        user.phone = phone;
      }
      // file upload handled by multer -> upload to Vercel Blob
      if (req.file) {
        try {
          const uploadResult = await uploadBuffer(
            req.file.buffer,
            req.file.mimetype,
          );
          // console.log(
          //   "[UPDATE-PROFILE] uploaded profile image to Vercel Blob:",
          //   uploadResult.url,
          // );
          user.photoPath = uploadResult.pathname;
          user.photoHost = uploadResult.host;
          user.photoAccess = uploadResult.access || "public";
        } catch (vercelErr) {
          // console.error(
          //   "[UPDATE-PROFILE] Vercel Blob upload failed",
          //   vercelErr,
          // );
          return res.status(500).json({
            success: false,
            message: "Failed to upload profile image",
          });
        }
      } else if (req.body.profileImage) {
        // legacy support for base64 strings: upload to Vercel Blob
        const match = req.body.profileImage.match(/^data:(.+);base64,(.+)$/);
        if (match) {
          const uploadResult = await uploadBuffer(
            Buffer.from(match[2], "base64"),
            match[1],
          );
          user.photoPath = uploadResult.pathname;
          user.photoHost = uploadResult.host;
          user.photoAccess = uploadResult.access || "public";
        }
      }

      // console.log("[UPDATE-PROFILE] Saving user to database...");
      const savedUser = await user.save();
      // console.log("[UPDATE-PROFILE] User saved successfully:", savedUser._id);

      res.status(200).json({
        success: true,
        message: "Profile updated successfully",
        user: {
          uid: savedUser.uid,
          fullname: savedUser.fullname,
          email: savedUser.email,
          phone: savedUser.phone,
          photoURL: await resolveUserPhotoUrl(savedUser),
        },
      });
    } catch (error) {
      // console.error("[UPDATE-PROFILE] Error updating profile:", error);
      res.status(500).json({
        success: false,
        message: "Error updating profile",
        error: error.message,
      });
    }
  },
);

module.exports = router;
