// User Dashboard JavaScript

let currentUser = null;

// Logout function
function logoutUser(event) {
  event?.preventDefault();

  // Clear all user data
  localStorage.removeItem("userData");
  localStorage.removeItem("userToken");
  localStorage.removeItem("authUser");

  // Redirect to login
  window.location.href = "/";
}

function showSection(sectionId) {
  // Hide all sections
  const sections = document.querySelectorAll(".content-section");
  sections.forEach((section) => section.classList.remove("active"));

  // Show selected section
  const selectedSection = document.getElementById(sectionId);
  if (selectedSection) {
    selectedSection.classList.add("active");

    // Load data if needed
    if (sectionId === "profile") {
      loadUserProfile();
    }
  }
}

function loadUserProfile() {
  // Get user data from localStorage or Firebase authUser
  let userData = JSON.parse(localStorage.getItem("userData"));

  // If not found in userData, try authUser
  if (!userData) {
    const authUser = JSON.parse(localStorage.getItem("authUser"));
    if (authUser) {
      userData = {
        uid: authUser.uid,
        email: authUser.email,
        fullname: authUser.displayName || "User",
        phone: "",
        plan: "Free",
        createdAt: new Date(),
      };
      localStorage.setItem("userData", JSON.stringify(userData));
    }
  }

  if (!userData) {
    window.location.href = "/";
    return;
  }

  currentUser = userData;

  // Display user info
  document.getElementById("userName").textContent = userData.fullname || "User";
  document.getElementById("userAvatar").textContent = (userData.fullname ||
    "U")[0].toUpperCase();

  // Display profile information
  document.getElementById("profileFullname").textContent = userData.fullname;
  document.getElementById("profileEmail").textContent = userData.email;
  document.getElementById("profilePhone").textContent = userData.phone || "-";
  document.getElementById("profilePlan").textContent = userData.plan || "Free";

  const createdAt = new Date(userData.createdAt).toLocaleDateString();
  document.getElementById("profileCreatedAt").textContent = createdAt;

  // Update dashboard
  updateDashboard();
}

// Change Password Form
document
  .getElementById("changePasswordForm")
  ?.addEventListener("submit", (e) => {
    e.preventDefault();

    const currentPassword = document.getElementById("currentPassword").value;
    const newPassword = document.getElementById("newPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (newPassword !== confirmPassword) {
      showAlert("Passwords do not match", "error");
      return;
    }

    if (newPassword.length < 6) {
      showAlert("Password must be at least 6 characters", "error");
      return;
    }

    const userData = JSON.parse(localStorage.getItem("userData"));

    fetch("/api/auth/change-password", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uid: userData.uid,
        currentPassword,
        newPassword,
      }),
    })
      .then((response) => response.json())
      .then((data) => {
        if (data.success) {
          showAlert("Password changed successfully", "success");
          document.getElementById("changePasswordForm").reset();
        } else {
          showAlert(data.message || "Error changing password", "error");
        }
      })
      .catch((error) => {
        // console.error("Error:", error);
        showAlert("Error changing password", "error");
      });
  });

function showAlert(message, type) {
  const alertDiv = document.getElementById("profileAlert");
  const className = type === "success" ? "alert-success" : "alert-error";
  alertDiv.innerHTML = `<div class="alert ${className}">${message}</div>`;

  setTimeout(() => {
    alertDiv.innerHTML = "";
  }, 5000);
}

// Edit Profile Form Handler
document
  .getElementById("editProfileForm")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const userData = JSON.parse(localStorage.getItem("userData"));
    if (!userData) {
      showAlert("User not logged in", "error");
      return;
    }

    const form = e.target;
    const formData = new FormData();
    formData.append("uid", userData.uid);
    formData.append(
      "fullname",
      document.getElementById("editFullName").value.trim(),
    );
    formData.append("phone", document.getElementById("editPhone").value.trim());
    const fileInput = document.getElementById("editProfileImage");
    if (fileInput.files && fileInput.files[0]) {
      formData.append("profileImage", fileInput.files[0]);
    }

    try {
      const response = await fetch("/api/auth/update-profile", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        showAlert("Profile updated successfully!", "success");
        // Update localStorage
        localStorage.setItem("userData", JSON.stringify(data.user));
        loadUserProfile();
      } else {
        showAlert(data.message || "Error updating profile", "error");
      }
    } catch (error) {
      // console.error("Profile update error:", error);
      showAlert("Error updating profile", "error");
    }
  });

// Initialize on page load
window.addEventListener("load", () => {
  loadUserProfile();
});
