import { and, desc, eq } from "drizzle-orm";
import { getDb } from "../../../db";
import { transactions } from "../../../db/schema";
import { apiError, cleanText, requestIdentity, validAmount } from "../shared";

type Payload = { id?: number; type?: "income" | "expense"; amount?: number; category?: string; date?: string; merchant?: string; account?: string; note?: string; recurring?: boolean };

const toClient = (row: typeof transactions.$inferSelect) => ({ id: row.id, type: row.type, amount: row.amountPaise / 100, category: row.category, date: row.date, merchant: row.merchant, account: row.account, note: row.note, recurring: row.recurring });

function validatePayload(payload: Payload) {
  const type = payload.type === "income" ? "income" : payload.type === "expense" ? "expense" : null;
  const amount = validAmount(payload.amount);
  const merchant = cleanText(payload.merchant, 80);
  const account = cleanText(payload.account, 40) || "UPI";
  const note = cleanText(payload.note, 120);
  const rawCategory = cleanText(payload.category, 50);
  const category = type === "income" ? "Income" : rawCategory;
  const date = typeof payload.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(payload.date) ? payload.date : null;
  if (!type || !amount || !merchant || !category || !date) return null;
  return { type, amountPaise: Math.round(amount * 100), merchant, account, note, category, date, recurring: Boolean(payload.recurring) };
}

export async function GET(request: Request) {
  try {
    const { email } = await requestIdentity(request); const db = await getDb();
    const rows = await db.select().from(transactions).where(eq(transactions.userEmail, email)).orderBy(desc(transactions.date), desc(transactions.id));
    return Response.json({ transactions: rows.map(toClient) });
  } catch (error) { return apiError(error); }
}

export async function POST(request: Request) {
  try {
    const identity = await requestIdentity(request); const values = validatePayload(await request.json() as Payload);
    if (!values) return Response.json({ error: "Enter a valid amount, description, category, and date." }, { status: 400 });
    const db = await getDb();
    const [row] = await db.insert(transactions).values({ ...values, userEmail: identity.email }).returning();
    return Response.json({ transaction: toClient(row) }, { status: 201 });
  } catch (error) { return apiError(error); }
}

export async function PUT(request: Request) {
  try {
    const identity = await requestIdentity(request); const payload = await request.json() as Payload; const id = Number(payload.id); const values = validatePayload(payload);
    if (!Number.isInteger(id) || id < 1 || !values) return Response.json({ error: "Invalid transaction." }, { status: 400 });
    const db = await getDb();
    const [row] = await db.update(transactions).set({ ...values, updatedAt: new Date().toISOString() }).where(and(eq(transactions.id, id), eq(transactions.userEmail, identity.email))).returning();
    if (!row) return Response.json({ error: "Transaction not found." }, { status: 404 });
    return Response.json({ transaction: toClient(row) });
  } catch (error) { return apiError(error); }
}

export async function DELETE(request: Request) {
  try {
    const identity = await requestIdentity(request); const id = Number(new URL(request.url).searchParams.get("id"));
    if (!Number.isInteger(id) || id < 1) return Response.json({ error: "Invalid transaction." }, { status: 400 });
    const db = await getDb();
    const [row] = await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userEmail, identity.email))).returning({ id: transactions.id });
    if (!row) return Response.json({ error: "Transaction not found." }, { status: 404 });
    return Response.json({ ok: true });
  } catch (error) { return apiError(error); }
}
