# 🔐 Security Configuration Guide

## Firebase Configuration Removed ✅

Firebase credentials have been **removed from the codebase** and moved to environment variables for security purposes.

### What Changed

- ❌ **Removed**: Hard-coded Firebase API keys from `firebase-config.js`
- ✅ **Updated**: `firebase-config.js` now contains only a security notice
- ✅ **Added**: Firebase configuration options in `.env` file (template in `.env.example`)
- ✅ **Removed**: Firebase script references from all HTML views

### Why This Matters

**Security Risk with Hard-Coded Credentials:**

```javascript
// ❌ BEFORE (INSECURE - Hard-coded API key)
const firebaseConfig = {
  apiKey: "AIzaSyA-kPA0lHKfq0540py5gw3bddUDVUzmTWo", // Exposed!
  authDomain: "countryroof-65fe5.firebaseapp.com", // Exposed!
  projectId: "countryroof-65fe5", // Exposed!
};
```

**Secure Way (Environment Variables):**

```javascript
// ✅ AFTER (SECURE - Using .env)
const firebaseConfig = {
  apiKey: process.env.FIREBASE_API_KEY,
  authDomain: process.env.FIREBASE_AUTH_DOMAIN,
  projectId: process.env.FIREBASE_PROJECT_ID,
};
```

## 📋 Configuration Steps

### Step 1: Update Your .env File

Copy credentials from Firebase Console:

```env
# .env file
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/realstate
PORT=5000
NODE_ENV=development

# Firebase Configuration (ONLY if using Firebase)
FIREBASE_API_KEY=your_actual_firebase_api_key_here
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
FIREBASE_PROJECT_ID=your_project_id_here
FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id_here
FIREBASE_APP_ID=your_app_id_here
```

### Step 2: Never Commit .env to Git

Add to `.gitignore`:

```
.env
.env.local
.env.*.local
```

### Step 3: Use Template File

Share `.env.example` with team (without credentials):

```bash
FIREBASE_API_KEY=your_firebase_api_key_here
FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
# ... etc
```

## 🔍 Comparison

| Aspect           | Before (Insecure)     | After (Secure)               |
| ---------------- | --------------------- | ---------------------------- |
| **Storage**      | Hard-coded in JS file | Environment variables        |
| **Visibility**   | Exposed in repository | Kept in .env (not committed) |
| **Risk Level**   | 🔴 Critical (High)    | 🟢 Low                       |
| **Git Tracking** | ❌ Exposed            | ✅ Protected by .gitignore   |
| **Team Sharing** | ❌ Not safe           | ✅ Safe (template provided)  |
| **Production**   | ❌ Not recommended    | ✅ Production ready          |

## 📁 File Changes

### Files Modified:

1. **public/js/firebase-config.js**
   - ❌ Removed hard-coded Firebase config
   - ✅ Added security notice
   - ℹ️ Now acts as documentation reference

2. **.env**
   - ✅ Added Firebase configuration section
   - ✅ Added Razorpay configuration section
   - ✅ Added notes for optional configs

3. **.env.example**
   - ✅ Updated with comprehensive template
   - ✅ Removed actual credentials
   - ✅ Added helpful comments

### Files Checked (Already Secure):

- ✅ `views/login.ejs` - No Firebase scripts
- ✅ `views/signup.ejs` - No Firebase scripts
- ✅ `views/phone-otp.ejs` - No Firebase scripts
- ✅ `views/admin-dashboard.ejs` - No Firebase scripts
- ✅ `views/user-dashboard.ejs` - No Firebase scripts

## 🛡️ Best Practices

### ✅ DO:

1. **Store secrets in .env**

   ```env
   FIREBASE_API_KEY=actual_key_here
   DATABASE_PASSWORD=actual_password_here
   ```

2. **Add .env to .gitignore**

   ```
   .env
   .env.local
   ```

3. **Use .env.example for templates**

   ```bash
   git add .env.example
   ```

4. **Rotate credentials regularly**
   - Regenerate API keys quarterly
   - Update .env with new values

5. **Use different credentials by environment**

   ```env
   # Development
   NODE_ENV=development
   FIREBASE_API_KEY=dev_key_here

   # Production
   NODE_ENV=production
   FIREBASE_API_KEY=prod_key_here
   ```

### ❌ DON'T:

1. **Don't hard-code secrets**

   ```javascript
   // ❌ NEVER DO THIS
   const apiKey = "AIzaSyA-kPA0lHKfq0540py5gw3bddUDVUzmTWo";
   ```

2. **Don't commit .env to Git**

   ```bash
   git add .env  # ❌ WRONG
   ```

3. **Don't use the same secret everywhere**

   ```env
   # ❌ WRONG - Using dev key in production
   NODE_ENV=production
   FIREBASE_API_KEY=dev_key_here
   ```

4. **Don't expose in version control**

   ```bash
   git log  # Can expose old secrets
   ```

5. **Don't share credentials via chat/email**
   - Use secure password managers
   - Use team credential management systems

## 🚀 Implementation

### For Development:

```bash
# 1. Copy template
cp .env.example .env

# 2. Add your credentials to .env
# (Edit .env file with actual values)

# 3. Verify .gitignore includes .env
cat .gitignore

# 4. Start server
npm run dev
```

### For Production:

```bash
# Use environment variables from deployment platform:

# Heroku
heroku config:set FIREBASE_API_KEY=your_key

# AWS Lambda
aws lambda update-function-configuration \
  --environment Variables={FIREBASE_API_KEY=your_key}

# Docker
docker run -e FIREBASE_API_KEY=your_key myapp:latest
```

## 🔐 Accessing Environment Variables

### In Backend (Node.js):

```javascript
const firebaseApiKey = process.env.FIREBASE_API_KEY;
const mongodbUri = process.env.MONGODB_URI;
const port = process.env.PORT || 5000;
```

### In Frontend (Send via API):

```javascript
// Backend endpoint to serve config (without sensitive parts)
fetch("/api/config")
  .then((res) => res.json())
  .then((config) => {
    // Use config that doesn't expose secrets
    console.log(config.authDomain); // OK to expose
    // DON'T expose: config.apiKey
  });
```

## 🔄 Rotating Credentials

### To Update Firebase Credentials:

1. **Generate new keys** in Firebase Console
2. **Update .env file** with new values
3. **Restart server** to load new values
4. **Verify** in logs
5. **Delete old keys** from Firebase Console

## 📊 Security Checklist

- ✅ Firebase credentials removed from code
- ✅ Environment variables configured
- ✅ .env file in .gitignore
- ✅ .env.example created and shared
- ✅ All view files cleaned
- ✅ Documentation updated
- ⬜ Add production environment variables
- ⬜ Set up secret management system
- ⬜ Enable .env encryption (optional)
- ⬜ Add credential rotation policy

## ⚙️ Next Steps

1. **Update your .env file** with actual Firebase credentials
2. **Verify .gitignore** includes .env
3. **Test the application** to ensure everything works
4. **Set up CI/CD** environment variables
5. **Document your** credential management process

---

**Security is an ongoing process. Review your credentials and practices regularly!** 🔐
