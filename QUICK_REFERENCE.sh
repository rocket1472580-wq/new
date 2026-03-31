#!/usr/bin/env bash

# 🔐 FIREBASE SECURITY - QUICK REFERENCE CARD
# 
# This file serves as a quick reference for Firebase security setup
# Read START_HERE.md or INDEX.md for complete documentation

# ============================================================================
# QUICK START
# ============================================================================

# Step 1: Update .env with your Firebase credentials
cp .env.example .env
# Edit .env and add:
# FIREBASE_API_KEY=your_key_here
# FIREBASE_AUTH_DOMAIN=your_domain_here
# ... etc

# Step 2: Start the server
npm run dev

# ============================================================================
# VERIFICATION COMMANDS
# ============================================================================

# Check no credentials are exposed
grep -r "AIzaSy" . 2>/dev/null | grep -v node_modules

# Verify .gitignore protection
cat .gitignore | grep .env

# Check .env file exists
ls -la .env

# ============================================================================
# GIT OPERATIONS - ALWAYS SAFE
# ============================================================================

# Safe to commit (no credentials exposed):
git add .
git commit -m "Your message"

# The following are PROTECTED:
# - .env (not in repo)
# - .env.local (not in repo)
# - node_modules (not in repo)

# The following are SHARED:
# - .env.example (safe - template only)
# - .gitignore (safe - protection rules)

# ============================================================================
# TEAM SETUP
# ============================================================================

# For new team members:
git clone <your-repo>
cp .env.example .env
# Add their own credentials to .env
npm install
npm run dev

# ============================================================================
# PRODUCTION SETUP
# ============================================================================

# Option 1: Heroku
heroku config:set FIREBASE_API_KEY=your_production_key
heroku config:set FIREBASE_AUTH_DOMAIN=your_production_domain
# ... etc

# Option 2: Docker
docker run \
  -e FIREBASE_API_KEY=your_key \
  -e FIREBASE_AUTH_DOMAIN=your_domain \
  your_app:latest

# Option 3: AWS Lambda
aws lambda update-function-configuration \
  --environment Variables={FIREBASE_API_KEY=your_key,FIREBASE_AUTH_DOMAIN=your_domain}

# ============================================================================
# CREDENTIAL ROTATION
# ============================================================================

# 1. Generate new keys in Firebase Console
# 2. Update .env file:
nano .env
# FIREBASE_API_KEY=new_key_here

# 3. Restart server
npm run dev

# 4. Verify everything works
# 5. Delete old keys from Firebase Console

# ============================================================================
# TROUBLESHOOTING
# ============================================================================

# Issue: "Firebase not initialized"
# Solution: Check .env has all Firebase variables

# Issue: "Server won't start"
# Solution: Verify .env exists and has correct format

# Issue: ".env not found"
# Solution: cp .env.example .env

# Issue: "Credentials leaked to Git"
# Solution: 
#   1. git rm --cached .env
#   2. Add .env to .gitignore
#   3. git add .gitignore
#   4. git commit -m "Fix: remove .env from tracking"
#   5. Regenerate credentials

# ============================================================================
# DOCUMENTATION FILES
# ============================================================================

# START_HERE.md                  👈 Read this first
# INDEX.md                       Complete documentation map
# FIREBASE_REMOVED.md            Quick setup (5 min)
# FIREBASE_SECURITY_UPDATE.md    What changed (10 min)
# SECURITY_GUIDE.md              Best practices (20 min)
# SECURITY_CHECKLIST.md          Verification (15 min)
# ARCHITECTURE_SECURITY.md       Visual diagrams (10 min)
# IMPLEMENTATION_SUMMARY.md      Full overview (15 min)

# ============================================================================
# KEY PRINCIPLES
# ============================================================================

# ✅ DO:
#   - Store credentials in .env
#   - Add .env to .gitignore
#   - Use .env.example for team
#   - Update credentials via .env
#   - Use different credentials per environment

# ❌ DON'T:
#   - Hard-code credentials
#   - Commit .env to Git
#   - Share credentials via chat/email
#   - Use same credentials everywhere
#   - Expose credentials in logs

# ============================================================================
# STATUS
# ============================================================================

# ✅ Code cleaned
# ✅ .env configured
# ✅ .gitignore created
# ✅ Documentation complete
# ⬜ Your .env credentials (ACTION NEEDED)

# Next Step: Update your .env file with Firebase credentials

# ============================================================================
