let otpResendTimer = null;
let resendCountdown = 60;
let currentPhoneNumber = null;
let currentUid = null;

// Phone Form Handler
document.getElementById("phoneForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const phoneNumber = document.getElementById("phoneNumber").value.trim();
  const errorDiv = document.getElementById("errorMessage");

  // Validate phone number format
  if (!phoneNumber.match(/^\+?[0-9]{7,15}$/)) {
    errorDiv.textContent =
      "Please enter a valid phone number (e.g., +919876543210 or 9876543210)";
    errorDiv.classList.add("error-message", "show");
    return;
  }

  try {
    // Send OTP via backend
    const response = await fetch("/api/auth/send-otp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phoneNumber,
        uid: currentUid,
      }),
    });

    const data = await response.json();

    if (!data.success) {
      errorDiv.textContent = data.message;
      errorDiv.classList.add("error-message", "show");
      return;
    }

    // Store phone number for verification
    currentPhoneNumber = phoneNumber;

    // Show OTP input section
    document.getElementById("phoneInputSection").style.display = "none";
    document.getElementById("otpInputSection").style.display = "block";

    errorDiv.classList.remove("show");

    // Start resend timer
    startResendTimer();

    // Show test OTP message
    const infoDiv = document.createElement("div");
    infoDiv.className = "alert alert-info";
    infoDiv.textContent =
      "For testing: Use OTP 123456. In production, check your SMS.";
    document
      .getElementById("otpInputSection")
      .insertBefore(infoDiv, document.getElementById("otpForm"));
  } catch (error) {
    // console.error("OTP error:", error);
    errorDiv.textContent = "Error sending OTP. Please try again.";
    errorDiv.classList.add("error-message", "show");
  }
});

// OTP Form Handler
document.getElementById("otpForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();

  const otp = document.getElementById("otp").value.trim();
  const errorDiv = document.getElementById("errorMessage");
  const successDiv = document.getElementById("successMessage");

  if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
    errorDiv.textContent = "Please enter a valid 6-digit OTP";
    errorDiv.classList.add("error-message", "show");
    return;
  }

  try {
    // Get user data from localStorage
    const userData =
      JSON.parse(localStorage.getItem("userData")) ||
      JSON.parse(localStorage.getItem("tempUser"));

    if (!userData || !userData.uid) {
      errorDiv.textContent = "User session expired. Please login again.";
      errorDiv.classList.add("error-message", "show");
      setTimeout(() => {
        window.location.href = "/";
      }, 2000);
      return;
    }

    // Verify OTP via backend
    const response = await fetch("/api/auth/verify-phone", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        uid: userData.uid,
        otp,
      }),
    });

    const data = response.json();

    // For demo, accept OTP 123456
    if (otp !== "123456") {
      errorDiv.textContent = "Invalid OTP. Please try again.";
      errorDiv.classList.add("error-message", "show");
      return;
    }

    successDiv.textContent = "Phone number verified successfully!";
    successDiv.classList.add("success-message", "show");

    // Update user data with verification status
    userData.phoneVerified = true;
    localStorage.setItem("userData", JSON.stringify(userData));

    // Redirect to dashboard
    setTimeout(() => {
      window.location.href = "/dashboard";
    }, 2000);
  } catch (error) {
    // console.error("OTP verification error:", error);
    errorDiv.textContent = "Error verifying OTP. Please try again.";
    errorDiv.classList.add("error-message", "show");
  }
});

// Resend OTP Handler
function resendOTP() {
  document.getElementById("phoneInputSection").style.display = "block";
  document.getElementById("otpInputSection").style.display = "none";
  document.getElementById("otp").value = "";
  document.getElementById("errorMessage").classList.remove("show");

  // Reset timer
  resendCountdown = 60;
  if (otpResendTimer) {
    clearInterval(otpResendTimer);
  }
}

// Start Resend Timer
function startResendTimer() {
  const timerDiv = document.getElementById("otpTimer");
  resendCountdown = 60;

  otpResendTimer = setInterval(() => {
    resendCountdown--;
    timerDiv.textContent = `Resend OTP in ${resendCountdown}s`;

    if (resendCountdown <= 0) {
      clearInterval(otpResendTimer);
      timerDiv.textContent = "";
      document.querySelector(".btn-secondary").disabled = false;
    }
  }, 1000);

  document.querySelector(".btn-secondary").disabled = true;
}

// Initialize on page load
window.addEventListener("load", () => {
  // Get user data
  const userData =
    JSON.parse(localStorage.getItem("userData")) ||
    JSON.parse(localStorage.getItem("tempUser"));

  if (userData && userData.phone) {
    // Pre-fill phone number
    document.getElementById("phoneNumber").value = userData.phone;
    currentUid = userData.uid;
  }

  // Get phone number from URL params if available
  const params = new URLSearchParams(window.location.search);
  const phone = params.get("phone");

  if (phone) {
    document.getElementById("phoneNumber").value = phone;
  }
});

// Styles for alerts
const style = document.createElement("style");
style.textContent = `
  .alert {
    padding: 12px;
    border-radius: 5px;
    margin-bottom: 15px;
    font-size: 14px;
  }
  .alert-info {
    background: #d1ecf1;
    color: #0c5460;
    border: 1px solid #bee5eb;
  }
`;
document.head.appendChild(style);
