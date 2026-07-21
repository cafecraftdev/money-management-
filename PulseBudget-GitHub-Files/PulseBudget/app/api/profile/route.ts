import { eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { profiles } from "../../../db/schema";
import { apiError, cleanText, requestIdentity } from "../shared";

const toClient = (row: typeof profiles.$inferSelect) => ({ displayName: row.displayName, currency: "INR" as const, monthlyIncomeTarget: row.monthlyIncomeTargetPaise / 100, savingsTarget: row.savingsTarget });
async function ensureProfile(email: string, displayName: string) { const db = await getDb(); const [existing] = await db.select().from(profiles).where(eq(profiles.userEmail, email)).limit(1); if (existing) return existing; const [created] = await db.insert(profiles).values({ userEmail: email, displayName }).returning(); return created; }
export async function GET(request: Request) { try { const identity = await requestIdentity(request); return Response.json({ profile: toClient(await ensureProfile(identity.email, identity.displayName)) }); } catch (error) { return apiError(error); } }
export async function PUT(request: Request) {
  try {
    const identity = await requestIdentity(request); const payload = await request.json() as { displayName?: string; monthlyIncomeTarget?: number; savingsTarget?: number };
    const displayName = cleanText(payload.displayName, 80); const monthlyIncomeTarget = Number(payload.monthlyIncomeTarget); const savingsTarget = Number(payload.savingsTarget);
    if (!displayName || !Number.isFinite(monthlyIncomeTarget) || monthlyIncomeTarget < 0 || monthlyIncomeTarget > 100000000 || !Number.isInteger(savingsTarget) || savingsTarget < 0 || savingsTarget > 100) return Response.json({ error: "Enter valid profile settings." }, { status: 400 });
    await ensureProfile(identity.email, identity.displayName);
    const db = await getDb();
    const [row] = await db.update(profiles).set({ displayName, monthlyIncomeTargetPaise: Math.round(monthlyIncomeTarget * 100), savingsTarget, updatedAt: new Date().toISOString() }).where(eq(profiles.userEmail, identity.email)).returning();
    return Response.json({ profile: toClient(row) });
  } catch (error) { return apiError(error); }
}
