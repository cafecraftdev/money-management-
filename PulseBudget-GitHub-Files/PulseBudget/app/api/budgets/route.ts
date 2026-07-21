import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { budgets } from "../../../db/schema";
import { apiError, cleanText, requestIdentity, validAmount } from "../shared";

const toClient = (row: typeof budgets.$inferSelect) => ({ id: row.id, category: row.category, limit: row.limitPaise / 100 });
function payloadValues(payload: { category?: string; limit?: number }) { const category = cleanText(payload.category, 50); const limit = validAmount(payload.limit); return category && limit ? { category, limitPaise: Math.round(limit * 100) } : null; }

export async function GET(request: Request) {
  try {
    const { email } = await requestIdentity(request); const db = await getDb();
    const rows = await db.select().from(budgets).where(eq(budgets.userEmail, email)).orderBy(asc(budgets.id));
    return Response.json({ budgets: rows.map(toClient) });
  } catch (error) { return apiError(error); }
}
export async function POST(request: Request) {
  try {
    const identity = await requestIdentity(request); const values = payloadValues(await request.json());
    if (!values) return Response.json({ error: "Enter a category and valid limit." }, { status: 400 });
    const db = await getDb();
    const existing = await db.select({ id: budgets.id }).from(budgets).where(and(eq(budgets.userEmail, identity.email), eq(budgets.category, values.category))).limit(1);
    if (existing.length) return Response.json({ error: "A budget already exists for this category." }, { status: 409 });
    const [row] = await db.insert(budgets).values({ ...values, userEmail: identity.email }).returning();
    return Response.json({ budget: toClient(row) }, { status: 201 });
  } catch (error) { return apiError(error); }
}
export async function PUT(request: Request) {
  try {
    const identity = await requestIdentity(request); const payload = await request.json() as { id?: number; category?: string; limit?: number }; const id = Number(payload.id); const values = payloadValues(payload);
    if (!Number.isInteger(id) || id < 1 || !values) return Response.json({ error: "Invalid budget." }, { status: 400 });
    const db = await getDb();
    const [row] = await db.update(budgets).set({ limitPaise: values.limitPaise, updatedAt: new Date().toISOString() }).where(and(eq(budgets.id, id), eq(budgets.userEmail, identity.email))).returning();
    if (!row) return Response.json({ error: "Budget not found." }, { status: 404 });
    return Response.json({ budget: toClient(row) });
  } catch (error) { return apiError(error); }
}
export async function DELETE(request: Request) {
  try {
    const identity = await requestIdentity(request); const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Invalid budget." }, { status: 400 });
    const db = await getDb();
    const [row] = await db.delete(budgets).where(and(eq(budgets.id, id), eq(budgets.userEmail, identity.email))).returning({ id: budgets.id });
    if (!row) return Response.json({ error: "Budget not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
