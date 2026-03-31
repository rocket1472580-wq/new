require("dotenv").config();
const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const app = express();
const PORT = process.env.PORT || 3000;

// Keep logs enabled by default so startup/runtime issues are visible.
if (process.env.DISABLE_CONSOLE_LOGS === "true") {
  ["log", "warn", "error", "info", "debug"].forEach((method) => {
    console[method] = () => {};
  });
}

// Connect to MongoDB
// console.log(
//   "[SERVER] MongoDB URI:",
//   process.env.MONGODB_URI ? "Configured" : "Using default",
// );

mongoose
  .connect(process.env.MONGODB_URI || "mongodb://localhost:27017/realstate", {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  })
  .then(() => {
    console.log("[MONGODB] Connected successfully");
  })
  .catch((err) => {
    console.error("[MONGODB] Connection error:", err.message);
  });

// Monitor MongoDB connection events
mongoose.connection.on("connected", () => {
  console.log("[MONGODB] Connected to MongoDB");
});

mongoose.connection.on("error", (err) => {
  console.error("[MONGODB] Connection error during operation:", err.message);
});

mongoose.connection.on("disconnected", () => {
  console.warn("[MONGODB] Disconnected from MongoDB");
});

// Middleware
app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));
app.use(express.static(path.join(__dirname, "public")));

// Set up EJS as the view engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Routes
app.use("/api/auth", require("./routes/auth"));
app.use("/api/plan", require("./routes/plan"));
app.use("/api/subscription", require("./routes/subscription"));
app.use("/api/properties", require("./routes/property"));
app.use("/api/projects", require("./routes/projects"));
app.use("/api/leads", require("./routes/lead"));
app.use("/api/help", require("./routes/help"));

// Authentication Middleware
const authenticateUser = (req, res, next) => {
  const user = req.headers["x-user"];
  if (!user) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  next();
};

// Render views
app.get("/", (req, res) => {
  res.render("auth");
});

app.get("/auth", (req, res) => {
  res.render("auth");
});

app.get("/admin-portal", (req, res) => {
  res.render("admin-portal");
});

app.get("/admin-setup", (req, res) => {
  res.render("admin-setup");
});

app.get("/delete-account", (req, res) => {
  res.render("delete-account");
});

app.get("/signup", (req, res) => {
  res.render("signup");
});

app.get("/phone-otp", (req, res) => {
  res.render("phone-otp");
});

app.get("/dashboard", (req, res) => {
  // User dashboard - will redirect based on role in frontend
  res.render("user-dashboard");
});

app.get("/admin-dashboard", (req, res) => {
  // Admin dashboard
  res.render("admin-dashboard");
});

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({ status: "Server is running" });
});

// Firebase config endpoint
app.get("/api/firebase-config", (req, res) => {
  res.status(200).json({
    apiKey: process.env.FIREBASE_API_KEY || "test_key",
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || "test.firebaseapp.com",
    projectId: process.env.FIREBASE_PROJECT_ID || "test_project",
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || "test.appspot.com",
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || "123456",
    appId: process.env.FIREBASE_APP_ID || "test_app_id",
  });
});

// Password update endpoint
app.post("/api/update-password", async (req, res) => {
  const User = require("./models/User");
  try {
    const { uid, currentPassword, newPassword } = req.body;

    // Validate input
    if (!uid || !currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters",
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
    console.error("Error updating password:", error);
    res.status(500).json({
      success: false,
      message: "Error updating password",
      error: error.message,
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

app.listen(PORT, () => {
  // replace console if necessary
  console.log(`Server running on port ${PORT}`);
});
