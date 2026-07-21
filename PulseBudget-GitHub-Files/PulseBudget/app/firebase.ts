"use client";

import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDIWpl2mwHCZTlTlspQsBHEuzhDZnaj7Ao",
  authDomain: "budget-consol.firebaseapp.com",
  projectId: "budget-consol",
  storageBucket: "budget-consol.firebasestorage.app",
  messagingSenderId: "607987526921",
  appId: "1:607987526921:web:a445c3081a01a19146b7d8",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

export async function apiFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = await auth.currentUser?.getIdToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}
