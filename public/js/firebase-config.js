// Firebase Configuration
// Load from .env file on backend

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js";
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  where,
  getDocs,
} from "https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js";

// Firebase config from environment
const firebaseConfig = {
  apiKey: window.FIREBASE_CONFIG?.apiKey || "AIzaSyA-kPA0lHKfq0540py5gw3bddUDVUzmTWo",
  authDomain: window.FIREBASE_CONFIG?.authDomain || "countryroof-65fe5.firebaseapp.com",
  projectId: window.FIREBASE_CONFIG?.projectId || "countryroof-65fe5",
  storageBucket: window.FIREBASE_CONFIG?.storageBucket || "countryroof-65fe5.appspot.com",
  messagingSenderId: window.FIREBASE_CONFIG?.messagingSenderId || "1063948572559",
  appId: window.FIREBASE_CONFIG?.appId || "1:1063948572559:web:8c5b7a5d8e9f0a1b2c3d",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// Configure Google Sign-In
googleProvider.setCustomParameters({
  prompt: "select_account",
});

export {
  auth,
  db,
  googleProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  collection,
  addDoc,
  query,
  where,
  getDocs,
};

