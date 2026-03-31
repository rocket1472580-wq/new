// Admin Dashboard JavaScript

function showSection(sectionId) {
  // Hide all sections
  const sections = document.querySelectorAll(".content-section");
  sections.forEach((section) => section.classList.remove("active"));

  // Show selected section
  const selectedSection = document.getElementById(sectionId);
  if (selectedSection) {
    selectedSection.classList.add("active");

    // Load data if needed
    if (sectionId === "manageUsers") {
      loadAllUsers();
    } else if (sectionId === "viewStats") {
      loadStatistics();
    }
  }
}

function loadAllUsers() {
  fetch("/api/auth/all-users")
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        displayUsers(data.users);
        updateUserStats(data.users);
      } else {
        showAlert("Error loading users", "error");
      }
    })
    .catch((error) => {
      // console.error("Error:", error);
      showAlert("Error loading users", "error");
    });
}

function displayUsers(users) {
  const tbody = document.getElementById("usersTableBody");
  tbody.innerHTML = "";

  if (users.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" style="text-align: center;">No users found</td></tr>';
    return;
  }

  users.forEach((user) => {
    const row = document.createElement("tr");
    const verificationStatus = user.phoneVerified ? "Verified" : "Not Verified";
    const statusBadge = user.phoneVerified
      ? "status-verified"
      : "status-unverified";
    const createdAt = new Date(user.createdAt).toLocaleDateString();

    row.innerHTML = `
      <td>${user.fullname}</td>
      <td>${user.email}</td>
      <td>${user.phone}</td>
      <td>${user.role}</td>
      <td><span class="status-badge ${statusBadge}">${verificationStatus}</span></td>
      <td>${createdAt}</td>
      <td>
        <button class="btn-danger" onclick="deleteUser('${user._id}')">Delete</button>
      </td>
    `;
    tbody.appendChild(row);
  });
}

function updateUserStats(users) {
  const totalUsers = users.length;
  const verifiedUsers = users.filter((u) => u.phoneVerified).length;
  const unverifiedUsers = totalUsers - verifiedUsers;

  document.getElementById("totalUsers").textContent = totalUsers;
  document.getElementById("verifiedUsers").textContent = verifiedUsers;
  document.getElementById("unverifiedUsers").textContent = unverifiedUsers;
}

function deleteUser(userId) {
  if (!confirm("Are you sure you want to delete this user?")) return;

  fetch(`/api/auth/delete-user/${userId}`, {
    method: "DELETE",
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        showAlert("User deleted successfully", "success");
        loadAllUsers();
      } else {
        showAlert(data.message || "Error deleting user", "error");
      }
    })
    .catch((error) => {
      // console.error("Error:", error);
      showAlert("Error deleting user", "error");
    });
}

function loadStatistics() {
  fetch("/api/auth/statistics")
    .then((response) => response.json())
    .then((data) => {
      if (data.success) {
        displayStatistics(data.stats);
      }
    })
    .catch((error) => {
      // console.error("Error:", error);
    });
}

function displayStatistics(stats) {
  const statsContent = document.getElementById("statsContent");
  statsContent.innerHTML = `
    <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
      <div class="stat-card">
        <h3>Total Users</h3>
        <div class="number">${stats.totalUsers || 0}</div>
      </div>
      <div class="stat-card">
        <h3>Admin User Accounts Created</h3>
        <div class="number">${stats.adminCreatedUsers || 0}/2</div>
      </div>
      <div class="stat-card">
        <h3>Verified Users</h3>
        <div class="number">${stats.verifiedUsers || 0}</div>
      </div>
      <div class="stat-card">
        <h3>Unverified Users</h3>
        <div class="number">${stats.unverifiedUsers || 0}</div>
      </div>
    </div>
  `;
}

// Create User Form Submission
document.getElementById("createUserForm")?.addEventListener("submit", (e) => {
  e.preventDefault();

  const formData = {
    fullname: document.getElementById("newUserName").value,
    email: document.getElementById("newUserEmail").value,
    phone: document.getElementById("newUserPhone").value,
    password: document.getElementById("newUserPassword").value,
    createdByAdmin: true,
  };

  fetch("/api/auth/admin-create-user", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(formData),
  })
    .then((response) => response.json())
    .then((data) => {
      const alertDiv = document.getElementById("createUserAlert");
      if (data.success) {
        alertDiv.innerHTML = `<div class="alert alert-success">${data.message}</div>`;
        document.getElementById("createUserForm").reset();

        // Reload users after creation
        setTimeout(() => {
          loadAllUsers();
        }, 1500);
      } else {
        alertDiv.innerHTML = `<div class="alert alert-error">${data.message}</div>`;
      }
    })
    .catch((error) => {
      // console.error("Error:", error);
      document.getElementById("createUserAlert").innerHTML =
        '<div class="alert alert-error">Error creating user</div>';
    });
});

function showAlert(message, type) {
  alert(`[${type.toUpperCase()}] ${message}`);
}

// Load initial data
window.addEventListener("load", () => {
  loadAllUsers();
});
