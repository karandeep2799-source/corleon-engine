import { randomUUID, timingSafeEqual } from "node:crypto";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { calculateTaxPaise, parseRupeesToPaise } from "../../../lib/business-money";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestBuckets = new Map<string, { count: number; resetAt: number }>();

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });
}
function authorized(req: NextRequest): boolean | "disabled" {
  const expected = process.env.CORLEON_BUSINESS_ACCESS_TOKEN;
  if (!expected || expected.length < 32) return "disabled";
  const provided = req.headers.get("x-corleon-business-token") || "";
  const a = Buffer.from(expected), b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}
function rateAllowed(req: NextRequest): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now(), current = requestBuckets.get(ip);
  if (!current || current.resetAt <= now) {
    requestBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (current.count >= 120) return false;
  current.count += 1;
  return true;
}
function sameOrigin(req: NextRequest): boolean {
  if (req.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === req.headers.get("host"); } catch { return false; }
}
function text(value: unknown, max = 1000): string | null {
  if (typeof value !== "string") return null;
  const result = value.trim();
  return result.length > 0 && result.length <= max ? result : null;
}
function optionalText(value: unknown, max = 1000): string | null {
  if (value === undefined || value === null || value === "") return null;
  return text(value, max);
}
function isoDate(value: unknown): Date | null {
  if (typeof value !== "string" || !value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}
async function getOrganization() {
  const id = process.env.CORLEON_BUSINESS_ORGANIZATION_ID;
  if (id) {
    const found = await prisma.organization.findUnique({ where: { id } });
    if (!found) throw new Error("BUSINESS_ORGANIZATION_NOT_FOUND");
    return found;
  }
  const slug = (process.env.CORLEON_BUSINESS_ORGANIZATION_SLUG || "corleon-business")
    .toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "corleon-business";
  return prisma.organization.upsert({
    where: { slug },
    update: {},
    create: { name: process.env.CORLEON_BUSINESS_ORGANIZATION_NAME || "Corleon Business", slug, currency: "INR", timezone: "Asia/Kolkata" },
  });
}
async function gate(req: NextRequest) {
  const auth = authorized(req);
  if (auth === "disabled") return { response: jsonError("Business workspace is disabled. Configure a 32+ character CORLEON_BUSINESS_ACCESS_TOKEN.", 503) };
  if (!auth) return { response: jsonError("Unauthorized. Enter the owner access key configured for this workspace.", 401) };
  if (!sameOrigin(req)) return { response: jsonError("Cross-origin requests are not allowed.", 403) };
  if (!rateAllowed(req)) return { response: jsonError("Rate limit reached. Try again in a minute.", 429) };
  try { return { organization: await getOrganization() }; }
  catch (error) {
    if (error instanceof Error && error.message === "BUSINESS_ORGANIZATION_NOT_FOUND") return { response: jsonError("The configured business organization does not exist.", 503) };
    console.error("Business workspace initialization failed:", error);
    return { response: jsonError("Business workspace database is unavailable. Check DATABASE_URL and Prisma migrations.", 503) };
  }
}
function paiseString(value: bigint | null | undefined) { return (value ?? BigInt(0)).toString(); }
async function audit(
  tx: Prisma.TransactionClient, organizationId: string,
  action: "CREATE" | "UPDATE" | "APPROVE" | "REJECT",
  entityType: string, entityId: string, after: Record<string, unknown>,
) {
  await tx.auditLog.create({ data: { organizationId, action, entityType, entityId, after: after as Prisma.InputJsonObject } });
}
function indiaMonthStart() {
  const indiaNow = new Date(Date.now() + 330 * 60_000);
  return new Date(Date.UTC(indiaNow.getUTCFullYear(), indiaNow.getUTCMonth(), 1) - 330 * 60_000);
}

export async function GET(req: NextRequest) {
  const session = await gate(req);
  if ("response" in session) return session.response;
  const organizationId = session.organization.id;
  const view = req.nextUrl.searchParams.get("view") || "dashboard";
  try {
    if (view === "leads") {
      const rows = await prisma.businessLead.findMany({ where: { organizationId }, orderBy: { updatedAt: "desc" }, take: 250 });
      return NextResponse.json(rows.map(row => ({ ...row, estimatedValuePaise: paiseString(row.estimatedValuePaise) })), { headers: { "Cache-Control": "no-store" } });
    }
    if (view === "transactions") {
      const rows = await prisma.businessTransaction.findMany({ where: { organizationId }, orderBy: { happenedAt: "desc" }, take: 250 });
      return NextResponse.json(rows.map(row => ({ ...row, amountPaise: paiseString(row.amountPaise) })), { headers: { "Cache-Control": "no-store" } });
    }
    if (view === "tasks") return NextResponse.json(await prisma.businessTask.findMany({ where: { organizationId }, orderBy: [{ status: "asc" }, { dueAt: "asc" }], take: 250 }), { headers: { "Cache-Control": "no-store" } });
    if (view === "approvals") return NextResponse.json(await prisma.businessApproval.findMany({ where: { organizationId }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 150 }), { headers: { "Cache-Control": "no-store" } });
    if (view === "invoices") {
      const rows = await prisma.businessInvoice.findMany({ where: { organizationId }, orderBy: { createdAt: "desc" }, take: 250 });
      return NextResponse.json(rows.map(row => ({ ...row, subtotalPaise: paiseString(row.subtotalPaise), taxPaise: paiseString(row.taxPaise), totalPaise: paiseString(row.totalPaise) })), { headers: { "Cache-Control": "no-store" } });
    }
    if (view === "workflows") return NextResponse.json(await prisma.businessWorkflow.findMany({ where: { organizationId }, orderBy: { updatedAt: "desc" }, take: 100 }), { headers: { "Cache-Control": "no-store" } });
    if (view === "audit") return NextResponse.json(await prisma.auditLog.findMany({
      where: { organizationId, entityType: { startsWith: "Business" } }, orderBy: { createdAt: "desc" }, take: 100,
    }), { headers: { "Cache-Control": "no-store" } });
    if (view !== "dashboard") return jsonError("Unknown business view.", 400);

    const start = indiaMonthStart();
    const [income, expenses, receivables, leadCount, pendingApprovals, openTasks, recentTransactions, invoiceCount] = await Promise.all([
      prisma.businessTransaction.aggregate({ where: { organizationId, kind: "INCOME", happenedAt: { gte: start } }, _sum: { amountPaise: true } }),
      prisma.businessTransaction.aggregate({ where: { organizationId, kind: "EXPENSE", happenedAt: { gte: start } }, _sum: { amountPaise: true } }),
      prisma.businessInvoice.aggregate({ where: { organizationId, status: "ISSUED" }, _sum: { totalPaise: true } }),
      prisma.businessLead.count({ where: { organizationId } }),
      prisma.businessApproval.count({ where: { organizationId, status: "PENDING" } }),
      prisma.businessTask.count({ where: { organizationId, status: { in: ["TODO", "IN_PROGRESS"] } } }),
      prisma.businessTransaction.findMany({ where: { organizationId }, orderBy: { happenedAt: "desc" }, take: 6 }),
      prisma.businessInvoice.count({ where: { organizationId } }),
    ]);
    const revenue = income._sum.amountPaise ?? BigInt(0), spent = expenses._sum.amountPaise ?? BigInt(0);
    return NextResponse.json({
      organization: { name: session.organization.name, currency: session.organization.currency, timezone: session.organization.timezone },
      period: "current-month", revenuePaise: paiseString(revenue), expensesPaise: paiseString(spent),
      netPaise: paiseString(revenue - spent), outstandingPaise: paiseString(receivables._sum.totalPaise),
      leadCount, pendingApprovals, openTasks, invoiceCount,
      recentTransactions: recentTransactions.map(row => ({ ...row, amountPaise: paiseString(row.amountPaise) })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Business workspace read failed:", error);
    return jsonError("Could not load business records. Verify database connectivity and that the Prisma migration has been applied.", 503);
  }
}

export async function POST(req: NextRequest) {
  const session = await gate(req);
  if ("response" in session) return session.response;
  let body: Record<string, unknown>;
  try { body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("Invalid request body.", 400); }
  catch { return jsonError("Request body must be valid JSON.", 400); }
  const organizationId = session.organization.id, action = body.action;
  try {
    if (action === "createLead") {
      const name = text(body.name, 120);
      const estimated = body.estimatedValue === undefined || body.estimatedValue === "" ? BigInt(0) : parseRupeesToPaise(String(body.estimatedValue));
      if (!name) return jsonError("A contact name is required.", 400);
      if (estimated === null || estimated < BigInt(0)) return jsonError("Enter a valid non-negative INR amount.", 400);
      const row = await prisma.$transaction(async tx => {
        const lead = await tx.businessLead.create({ data: {
          organizationId, name, company: optionalText(body.company, 120), email: optionalText(body.email, 180),
          phone: optionalText(body.phone, 40), source: optionalText(body.source, 80), notes: optionalText(body.notes, 2000),
          estimatedValuePaise: estimated, currency: "INR",
        } });
        await audit(tx, organizationId, "CREATE", "BusinessLead", lead.id, { name, status: lead.status });
        return lead;
      });
      return NextResponse.json({ ...row, estimatedValuePaise: paiseString(row.estimatedValuePaise) }, { status: 201 });
    }
    if (action === "createTransaction") {
      const description = text(body.description, 180), category = text(body.category, 80), kind = body.kind;
      const amount = parseRupeesToPaise(String(body.amount ?? "")), happenedAt = body.happenedAt ? isoDate(body.happenedAt) : new Date();
      if (!description || !category || !["INCOME", "EXPENSE"].includes(String(kind)) || amount === null || amount <= BigInt(0) || !happenedAt) {
        return jsonError("Enter a description, category, valid date and positive INR amount.", 400);
      }
      const row = await prisma.$transaction(async tx => {
        const transaction = await tx.businessTransaction.create({ data: {
          organizationId, description, category, kind: kind as "INCOME" | "EXPENSE", amountPaise: amount,
          party: optionalText(body.party, 120), reference: optionalText(body.reference, 100), happenedAt, currency: "INR",
        } });
        await audit(tx, organizationId, "CREATE", "BusinessTransaction", transaction.id, { kind, amountPaise: amount.toString(), description });
        return transaction;
      });
      return NextResponse.json({ ...row, amountPaise: paiseString(row.amountPaise) }, { status: 201 });
    }
    if (action === "createTask") {
      const title = text(body.title, 180), dueAt = body.dueAt ? isoDate(body.dueAt) : null;
      if (!title || (body.dueAt && !dueAt)) return jsonError("Enter a task title and a valid optional due date.", 400);
      const row = await prisma.$transaction(async tx => {
        const task = await tx.businessTask.create({ data: { organizationId, title, description: optionalText(body.description, 2000), dueAt } });
        await audit(tx, organizationId, "CREATE", "BusinessTask", task.id, { title, status: task.status });
        return task;
      });
      return NextResponse.json(row, { status: 201 });
    }
    if (action === "createApproval") {
      const title = text(body.title, 180);
      if (!title) return jsonError("An approval title is required.", 400);
      const row = await prisma.$transaction(async tx => {
        const approval = await tx.businessApproval.create({ data: {
          organizationId, title, detail: optionalText(body.detail, 1000), risk: optionalText(body.risk, 120), requestedBy: "OWNER",
        } });
        await audit(tx, organizationId, "CREATE", "BusinessApproval", approval.id, { title, status: approval.status });
        return approval;
      });
      return NextResponse.json(row, { status: 201 });
    }
    if (action === "createInvoice") {
      const customerName = text(body.customerName, 140), description = text(body.description, 200);
      const subtotal = parseRupeesToPaise(String(body.subtotal ?? ""));
      const taxRateBps = body.taxRateBps === undefined ? 1800 : Number(body.taxRateBps);
      const dueAt = body.dueAt ? isoDate(body.dueAt) : null;
      if (!customerName || !description || subtotal === null || subtotal <= BigInt(0) || !Number.isInteger(taxRateBps) ||
          taxRateBps < 0 || taxRateBps > 2800 || (body.dueAt && !dueAt)) {
        return jsonError("Enter a customer, description, positive amount and valid GST rate/date.", 400);
      }
      const tax = calculateTaxPaise(subtotal, taxRateBps);
      const invoiceNumber = "INV-" + new Date().getFullYear() + "-" + randomUUID().slice(0, 8).toUpperCase();
      const row = await prisma.$transaction(async tx => {
        const invoice = await tx.businessInvoice.create({ data: {
          organizationId, invoiceNumber, customerName, customerEmail: optionalText(body.customerEmail, 180),
          description, subtotalPaise: subtotal, taxRateBps, taxPaise: tax, totalPaise: subtotal + tax,
          dueAt, status: "DRAFT", currency: "INR",
        } });
        await audit(tx, organizationId, "CREATE", "BusinessInvoice", invoice.id, { invoiceNumber, totalPaise: (subtotal + tax).toString(), status: invoice.status });
        return invoice;
      });
      return NextResponse.json({ ...row, subtotalPaise: paiseString(row.subtotalPaise), taxPaise: paiseString(row.taxPaise), totalPaise: paiseString(row.totalPaise) }, { status: 201 });
    }
    if (action === "createWorkflow") {
      const name = text(body.name, 120), triggerType = text(body.triggerType, 80), actionType = text(body.actionType, 80);
      if (!name || !triggerType || !actionType) return jsonError("Enter a workflow name, trigger and action.", 400);
      const row = await prisma.$transaction(async tx => {
        const workflow = await tx.businessWorkflow.create({ data: {
          organizationId, name, description: optionalText(body.description, 600), triggerType, actionType, status: "DRAFT",
        } });
        await audit(tx, organizationId, "CREATE", "BusinessWorkflow", workflow.id, { name, status: workflow.status });
        return workflow;
      });
      return NextResponse.json(row, { status: 201 });
    }
    return jsonError("Unsupported business action.", 400);
  } catch (error) {
    console.error("Business workspace write failed:", error);
    return jsonError("The change could not be saved. Check database connectivity and try again.", 503);
  }
}

export async function PATCH(req: NextRequest) {
  const session = await gate(req);
  if ("response" in session) return session.response;
  let body: Record<string, unknown>;
  try { body = await req.json(); if (!body || typeof body !== "object" || Array.isArray(body)) return jsonError("Invalid request body.", 400); }
  catch { return jsonError("Request body must be valid JSON.", 400); }
  const organizationId = session.organization.id, id = text(body.id, 100);
  if (!id) return jsonError("A valid record ID is required.", 400);
  try {
    if (body.action === "decideApproval") {
      const status = body.status;
      if (!["APPROVED", "REJECTED"].includes(String(status))) return jsonError("Choose approve or reject.", 400);
      const result = await prisma.$transaction(async tx => {
        const changed = await tx.businessApproval.updateMany({
          where: { id, organizationId, status: "PENDING" },
          data: { status: status as "APPROVED" | "REJECTED", reviewedBy: "OWNER", reviewedAt: new Date(), decisionNotes: optionalText(body.notes, 500) },
        });
        if (!changed.count) return null;
        const item = await tx.businessApproval.findFirst({ where: { id, organizationId } });
        if (item) await audit(tx, organizationId, status === "APPROVED" ? "APPROVE" : "REJECT", "BusinessApproval", id, { status });
        return item;
      });
      if (!result) return jsonError("This approval was already decided or no longer exists.", 409);
      return NextResponse.json(result);
    }
    if (body.action === "updateTaskStatus") {
      const status = body.status;
      if (!["TODO", "IN_PROGRESS", "DONE"].includes(String(status))) return jsonError("Invalid task status.", 400);
      const result = await prisma.$transaction(async tx => {
        const changed = await tx.businessTask.updateMany({
          where: { id, organizationId }, data: { status: status as "TODO" | "IN_PROGRESS" | "DONE", completedAt: status === "DONE" ? new Date() : null },
        });
        if (!changed.count) return null;
        const item = await tx.businessTask.findFirst({ where: { id, organizationId } });
        if (item) await audit(tx, organizationId, "UPDATE", "BusinessTask", id, { status });
        return item;
      });
      if (!result) return jsonError("Task not found.", 404);
      return NextResponse.json(result);
    }
    if (body.action === "updateLeadStatus") {
      const status = body.status;
      if (!["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL", "WON", "LOST"].includes(String(status))) return jsonError("Invalid lead status.", 400);
      const result = await prisma.$transaction(async tx => {
        const changed = await tx.businessLead.updateMany({
          where: { id, organizationId },
          data: { status: status as "NEW" | "CONTACTED" | "QUALIFIED" | "PROPOSAL" | "WON" | "LOST" },
        });
        if (!changed.count) return null;
        const item = await tx.businessLead.findFirst({ where: { id, organizationId } });
        if (item) await audit(tx, organizationId, "UPDATE", "BusinessLead", id, { status });
        return item;
      });
      if (!result) return jsonError("Lead not found.", 404);
      return NextResponse.json({ ...result, estimatedValuePaise: paiseString(result.estimatedValuePaise) });
    }
    if (body.action === "updateWorkflowStatus") {
      const status = body.status;
      if (!["DRAFT", "ACTIVE", "PAUSED"].includes(String(status))) return jsonError("Invalid workflow status.", 400);
      const result = await prisma.$transaction(async tx => {
        const changed = await tx.businessWorkflow.updateMany({ where: { id, organizationId }, data: { status: status as "DRAFT" | "ACTIVE" | "PAUSED" } });
        if (!changed.count) return null;
        const item = await tx.businessWorkflow.findFirst({ where: { id, organizationId } });
        if (item) await audit(tx, organizationId, "UPDATE", "BusinessWorkflow", id, { status });
        return item;
      });
      if (!result) return jsonError("Workflow not found.", 404);
      return NextResponse.json(result);
    }
    if (body.action === "updateInvoiceStatus") {
      const status = body.status;
      if (!["ISSUED", "PAID", "VOID"].includes(String(status))) {
        return jsonError("Invoices can only move to ISSUED, PAID or VOID.", 400);
      }
      const result = await prisma.$transaction(async tx => {
        const current = await tx.businessInvoice.findFirst({ where: { id, organizationId } });
        if (!current) return null;
        const allowed =
          (current.status === "DRAFT" && (status === "ISSUED" || status === "VOID")) ||
          (current.status === "ISSUED" && (status === "PAID" || status === "VOID"));
        if (!allowed) return null;

        const now = new Date();
        const changed = await tx.businessInvoice.updateMany({
          where: { id, organizationId, status: current.status },
          data: {
            status: status as "ISSUED" | "PAID" | "VOID",
            ...(status === "ISSUED" ? { issuedAt: now } : {}),
            ...(status === "PAID" ? { paidAt: now } : {}),
          },
        });
        if (changed.count !== 1) return null;

        const item = await tx.businessInvoice.findFirst({ where: { id, organizationId } });
        if (!item) return null;

        if (status === "PAID") {
          const transaction = await tx.businessTransaction.create({
            data: {
              organizationId,
              kind: "INCOME",
              description: "Invoice payment · " + item.invoiceNumber,
              category: "Invoice payment",
              party: item.customerName,
              reference: item.invoiceNumber,
              amountPaise: item.totalPaise,
              currency: "INR",
              happenedAt: now,
            },
          });
          await audit(tx, organizationId, "CREATE", "BusinessTransaction", transaction.id, {
            kind: "INCOME",
            amountPaise: transaction.amountPaise.toString(),
            description: transaction.description,
            invoiceNumber: item.invoiceNumber,
          });
        }

        await audit(tx, organizationId, "UPDATE", "BusinessInvoice", id, { status, invoiceNumber: item.invoiceNumber });
        return item;
      });
      if (!result) return jsonError("Invoice not found or this invoice state transition is not allowed.", 409);
      return NextResponse.json({
        ...result,
        subtotalPaise: paiseString(result.subtotalPaise),
        taxPaise: paiseString(result.taxPaise),
        totalPaise: paiseString(result.totalPaise),
      });
    }
    return jsonError("Unsupported business update.", 400);
  } catch (error) {
    console.error("Business workspace update failed:", error);
    return jsonError("The update could not be saved. Try again.", 503);
  }
}
