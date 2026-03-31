// Login Form Handler (User Login)
document.getElementById("loginForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const errorDiv = document.getElementById("errorMessage");

  try {
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    const data = await response.json();

    if (!data.success) {
      errorDiv.textContent = data.message;
      errorDiv.classList.add("error-message", "show");
      return;
    }

    // Store user data
    localStorage.setItem("userData", JSON.stringify(data.user));

    errorDiv.textContent = "Login successful! Redirecting...";
    errorDiv.classList.remove("error-message");
    errorDiv.classList.add("success-message", "show");

    // Redirect to dashboard
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 2000);
  } catch (error) {
    // console.error("Login error:", error);
    errorDiv.textContent = "Error during login";
    errorDiv.classList.add("error-message", "show");
  }
});

// Admin Login Handler (separate endpoint)
document
  .getElementById("adminLoginForm")
  ?.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;
    const errorDiv = document.getElementById("adminErrorMessage");

    try {
      const response = await fetch("/api/auth/admin-login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!data.success) {
        errorDiv.textContent = data.message;
        errorDiv.classList.add("error-message", "show");
        return;
      }

      // Store admin data
      localStorage.setItem("adminData", JSON.stringify(data.user));

      errorDiv.textContent = "Admin login successful! Redirecting...";
      errorDiv.classList.remove("error-message");
      errorDiv.classList.add("success-message", "show");

      // Redirect to admin dashboard
      setTimeout(() => {
        window.location.href = "/admin-dashboard";
      }, 2000);
    } catch (error) {
      // console.error("Admin login error:", error);
      errorDiv.textContent = "Error during login";
      errorDiv.classList.add("error-message", "show");
    }
  });

// Signup Form Handler
document.getElementById("signupForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const fullname = document.getElementById("fullname").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;
  const errorDiv = document.getElementById("errorMessage");
  const successDiv = document.getElementById("successMessage");

  // Reset messages
  errorDiv.classList.remove("show");
  successDiv.classList.remove("show");

  // Validate passwords match
  if (password !== confirmPassword) {
    errorDiv.textContent = "Passwords do not match!";
    errorDiv.classList.add("error-message", "show");
    return;
  }

  // Validate password length
  if (password.length < 6) {
    errorDiv.textContent = "Password must be at least 6 characters long";
    errorDiv.classList.add("error-message", "show");
    return;
  }

  try {
    // Register user via backend API
    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        fullname,
        phone,
        email,
        password,
      }),
    });

    const data = await response.json();

    if (!data.success) {
      // Check if it's a "user already exists" error
      if (data.message.includes("already registered")) {
        errorDiv.innerHTML = `
          <div style="color: #721c24; background: #f8d7da; border: 1px solid #f5c6cb; padding: 12px; border-radius: 5px; margin-top: 20px;">
            <strong>⚠️ ${data.message}</strong><br>
            <small style="display: block; margin-top: 8px;">
              You can <a href="/delete-account" style="color: #e74c3c; text-decoration: underline; font-weight: 600;">delete your old account</a> to re-register with this email.
            </small>
          </div>
        `;
      } else {
        errorDiv.textContent = data.message;
        errorDiv.classList.add("error-message", "show");
      }
      return;
    }

    // Store user data
    localStorage.setItem("userData", JSON.stringify(data.user));

    successDiv.textContent = "Account created successfully! Redirecting...";
    successDiv.classList.add("success-message", "show");

    // Redirect to dashboard
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 2000);
  } catch (error) {
    // console.error("Signup error:", error);
    errorDiv.textContent = "Error during signup";
    errorDiv.classList.add("error-message", "show");
  }
});

// Check if user is already logged in
auth.onAuthStateChanged((user) => {
  if (user) {
    // console.log("User is logged in:", user.email);
    // Optionally redirect if on auth pages
    const currentPage = window.location.pathname;
    if (currentPage === "/" || currentPage === "/signup") {
      window.location.href = "/dashboard";
    }
  }
});
