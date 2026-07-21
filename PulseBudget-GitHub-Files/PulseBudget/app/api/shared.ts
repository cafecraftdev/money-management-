import { createRemoteJWKSet, jwtVerify } from "jose";

const PROJECT_ID = "budget-consol";
const firebaseKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

export async function requestIdentity(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) throw new Error("UNAUTHORIZED");
  try {
    const { payload } = await jwtVerify(token, firebaseKeys, { audience: PROJECT_ID, issuer: `https://securetoken.google.com/${PROJECT_ID}` });
    const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    if (!email || !payload.sub) throw new Error("UNAUTHORIZED");
    return { email, displayName: typeof payload.name === "string" ? payload.name : email };
  } catch { throw new Error("UNAUTHORIZED"); }
}

export function cleanText(value: unknown, maxLength: number) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

export function validAmount(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 && amount <= 100000000 ? amount : null;
}

export function apiError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected error";
  if (message === "UNAUTHORIZED") return Response.json({ error: "Please sign in again." }, { status: 401 });
  const tableMissing = message.includes("no such table") || message.includes("D1 binding");
  return Response.json({ error: tableMissing ? "The secure data store is still being prepared. Please refresh shortly." : "We could not complete that request." }, { status: 500 });
}
