# 🔐 Firebase Authentication Setup Guide

## Quick Start (5 minutes)

### Step 1: Get Firebase Credentials

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Select or create your project (countryroof-65fe5 or new one)
3. Click **Settings** ⚙️ → **Project Settings**
4. Go to **General** tab
5. Under "Your apps" → Web app config, copy all values
6. Or find in **Service Accounts** tab → **Generate New Private Key**

### Step 2: Update .env File

```bash
# Firebase Configuration
FIREBASE_API_KEY=your_api_key_here
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id
FIREBASE_STORAGE_BUCKET=your_project.appspot.com
FIREBASE_MESSAGING_SENDER_ID=your_sender_id
FIREBASE_APP_ID=your_app_id
```

### Step 3: Enable Authentication Methods

1. In Firebase Console → **Authentication** → **Sign-in method**
2. Enable:
   - ✅ **Email/Password**
   - ✅ **Google** (if using Google Sign-In)

### Step 4: Enable Firestore Database

1. Firebase Console → **Firestore Database**
2. Click **Create Database**
3. Choose **Start in test mode** (development)
4. Select region
5. Create

### Step 5: Set Firestore Security Rules

Go to **Firestore Database** → **Rules** and replace with:

```json
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth.uid == userId ||
                          request.auth.token.role == "admin";
    }
    match /admin/{adminId} {
      allow read, write: if request.auth.token.role == "admin";
    }
  }
}
```

### Step 6: Create Admin User (First Time)

1. Visit: `http://localhost:5000/admin-portal`
2. It will show a login form
3. First, create admin account via **Firebase Console**:
   - Authentication → Users → Add User
   - Email: your_admin@example.com
   - Password: Your strong password
4. Then in **Firestore**:
   - Add document to `users` collection
   - Set fields: `uid`, `email`, `fullname`, `role: "admin"`

### Step 7: Test Everything

- ✅ Visit `http://localhost:5000/` - User Sign In/Up with Google
- ✅ Visit `http://localhost:5000/admin-portal` - Admin Login
- ✅ After admin login - See user list and delete functionality

---

## Firebase Features Enabled

### ✅ User Authentication

- Email/Password Sign Up
- Email/Password Sign In
- Google Sign-In (for quick signup)
- Auto-redirect to dashboard

### ✅ Admin Portal (/admin-portal)

- Separate secure login page
- Admin-only access verification
- User list management
- Delete users functionality
- Real-time user count

### ✅ Data Storage

- Firestore database for user profiles
- Auto-save on signup/login
- Role-based access control (user/admin)

---

## Environment Variables (.env)

Add these to your `.env` file:

```env
# MongoDB (keep existing)
MONGODB_URI=mongodb+srv://...
PORT=5000
NODE_ENV=development

# Firebase Configuration
FIREBASE_API_KEY=AIzaSyA-kPA0lHKfq0540py5gw...
FIREBASE_AUTH_DOMAIN=countryroof-65fe5.firebaseapp.com
FIREBASE_PROJECT_ID=countryroof-65fe5
FIREBASE_STORAGE_BUCKET=countryroof-65fe5.appspot.com
FIREBASE_MESSAGING_SENDER_ID=1063948572559
FIREBASE_APP_ID=1:1063948572559:web:8c5b7a...

# Optional: Razorpay
# RAZORPAY_KEY_ID=...
# RAZORPAY_KEY_SECRET=...
```

---

## User Flow

### 👤 Regular User

```
1. Visit http://localhost:5000/
2. Sign up (Email or Google)
3. Redirects to /dashboard
4. Can't delete own account
5. Admin can delete if needed
```

### 👨‍💼 Admin User

```
1. Login at http://localhost:5000/admin-portal
2. See all users list
3. Delete users by clicking 🗑️ Delete button
4. Logout and return to login form
```

---

## Troubleshooting

### ❌ Firebase Config Not Loading

- Check `.env` file exists in `/backend` folder
- Verify all FIREBASE\_\* variables are set
- Restart server: `npm start`

### ❌ Google Sign-In Not Working

- Ensure **Google provider enabled** in Firebase
- Check OAuth 2.0 Client ID is set correctly
- Add localhost:5000 to **Authorized JavaScript origins**

### ❌ Admin Login Shows "Only admins can access"

- User might not have `role: "admin"` in Firestore
- Make sure user document exists with `role: "admin"`
- Check Firestore security rules allow admin reads

### ❌ "Email already in use"

This is normal! It means:

- User already registered with this email
- Admin needs to delete user first in admin panel
- Then user can re-signup

---

## File Changes Summary

| File                           | Change                                                        |
| ------------------------------ | ------------------------------------------------------------- |
| `views/auth.ejs`               | New Firebase-based auth page (Sign In/Sign Up)                |
| `views/admin-portal.ejs`       | New admin-only portal with user management                    |
| `public/js/firebase-config.js` | Updated to initialize Firebase SDK                            |
| `server.js`                    | New routes for /auth, /admin-portal, Firebase config endpoint |
| `.env`                         | Add FIREBASE\_\* variables                                    |

---

## Next Steps

1. ✅ Add Firebase credentials to `.env`
2. ✅ Run `npm start`
3. ✅ Test user signup/login at `http://localhost:5000/`
4. ✅ Test admin portal at `http://localhost:5000/admin-portal`
5. ✅ Try Google Sign-In
6. ✅ Test user deletion from admin panel

---

## Security Notes

🔐 **Admin Portal URL** (`/admin-portal`) is not advertised publicly

- Only admins and team members know this URL
- Users can't see it in the normal login page
- Can change URL to something random like `/secret-admin-portal-12345`

🔐 **No More Delete Account for Users**

- Users can't delete their own accounts
- Only admins can manage user deletions
- This prevents accidental data loss

🔐 **Firebase Security Rules**

- Rules enforce role-based access
- Users can only modify their own documents
- Admins can modify any user documents

---

## Support

Need help? Check:

- Firebase Console → Authentication → Logs (for auth errors)
- Browser Console (F12) → Console tab (for client errors)
- Server logs (terminal where `npm start` runs)

Happy authenticating! 🎉
