import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  orderBy,
  writeBatch,
  serverTimestamp
} from 'firebase/firestore';

const firebaseConfig = {
  apiKey: "AIzaSyASCRO9d2gAS0vwRvEhPhtrs9oyeIC8vak",
  authDomain: "smart-room-d7b8e.firebaseapp.com",
  projectId: "smart-room-d7b8e",
  storageBucket: "smart-room-d7b8e.firebasestorage.app",
  messagingSenderId: "222521349583",
  appId: "1:222521349583:web:61b7a57b43407439446eba",
  measurementId: "G-RJFWPSG1GR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export {
  collection,
  doc,
  addDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  getDocs,
  orderBy,
  writeBatch,
  serverTimestamp
};

export default app;
