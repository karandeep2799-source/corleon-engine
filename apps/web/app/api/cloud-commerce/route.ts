import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cloudCommercePrisma as prisma } from "../../../lib/cloud-commerce/prisma";
import {
  CloudCommerceValidationError,
  optionalText,
  parseInventory,
  parsePricePaise,
  requiredText,
  slugify,
  validateWorkspaceSlug,
} from "../../../lib/cloud-commerce/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };
const buckets = new Map<string, { count: number; resetAt: number }>();

function authorize(request: NextRequest): boolean {
  const expected = process.env.CORLEON_CLOUD_ACCESS_TOKEN;
  const provided = request.headers.get("x-corleon-cloud-token");
  if (!expected || !provided) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(provided);
  return a.length === b.length && timingSafeEqual(a, b);
}

function rateAllowed(request: NextRequest): boolean {
  const key = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (current.count >= 30) return false;
  current.count += 1;
  return true;
}

function errorResponse(message: string, status: number) {
  return NextResponse.json({ error: message }, { status, headers });
}

async function getWorkspace(request: NextRequest) {
  const slug = validateWorkspaceSlug(request.headers.get("x-corleon-workspace"));
  return prisma.cloudWorkspace.upsert({
    where: { slug },
    create: { name: slug === "owner-workspace" ? "Owner Workspace" : slug.replace(/-/g, " "), slug },
    update: {},
  });
}

export async function GET(request: NextRequest) {
  if (!process.env.CORLEON_CLOUD_ACCESS_TOKEN) {
    return errorResponse("Cloud & Commerce is disabled. Configure CORLEON_CLOUD_ACCESS_TOKEN server-side.", 503);
  }
  if (!authorize(request)) return errorResponse("Unauthorized. Add your Cloud & Commerce access token.", 401);
  if (!rateAllowed(request)) return errorResponse("Rate limit reached. Wait a minute and retry.", 429);

  try {
    const workspace = await getWorkspace(request);
    const [projects, products, agents, deployments, auditLogs] = await Promise.all([
      prisma.cloudProject.findMany({ where: { workspaceId: workspace.id }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.cloudProduct.findMany({ where: { workspaceId: workspace.id }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.cloudAgent.findMany({ where: { workspaceId: workspace.id }, orderBy: { updatedAt: "desc" }, take: 50 }),
      prisma.cloudDeployment.findMany({ where: { workspaceId: workspace.id }, include: { project: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.cloudAuditLog.findMany({ where: { workspaceId: workspace.id }, orderBy: { createdAt: "desc" }, take: 12 }),
    ]);
    return NextResponse.json({
      workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug, currency: workspace.currency },
      metrics: { projects: projects.length, products: products.length, agents: agents.length, deployments: deployments.length },
      projects, products: products.map((product) => ({ ...product, pricePaise: product.pricePaise.toString() })),
      agents, deployments, auditLogs,
      capabilities: { database: "connected", paymentExecution: false, liveDeployments: false, domainPurchases: false },
    }, { headers });
  } catch (error) {
    console.error("Cloud & Commerce overview failed:", error);
    return errorResponse("Cloud & Commerce could not load. Check DATABASE_URL and apply the Prisma migration.", 503);
  }
}

export async function POST(request: NextRequest) {
  if (!process.env.CORLEON_CLOUD_ACCESS_TOKEN) {
    return errorResponse("Cloud & Commerce is disabled. Configure CORLEON_CLOUD_ACCESS_TOKEN server-side.", 503);
  }
  if (!authorize(request)) return errorResponse("Unauthorized. Add your Cloud & Commerce access token.", 401);
  if (!rateAllowed(request)) return errorResponse("Rate limit reached. Wait a minute and retry.", 429);

  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return errorResponse("Invalid request body.", 400);
    const input = body as Record<string, unknown>;
    const workspace = await getWorkspace(request);
    let resourceType: string;
    let resource: { id: string };

    if (input.kind === "project") {
      const name = requiredText(input.name, "Project name", 100);
      resourceType = "project";
      resource = await prisma.cloudProject.create({
        data: { workspaceId: workspace.id, name, slug: slugify(name), type: input.type === "application" ? "application" : "website", description: optionalText(input.description, "Description", 500) },
        select: { id: true },
      });
    } else if (input.kind === "product") {
      const name = requiredText(input.name, "Product name", 100);
      resourceType = "product";
      resource = await prisma.cloudProduct.create({
        data: { workspaceId: workspace.id, name, slug: slugify(name), description: optionalText(input.description, "Description", 500), pricePaise: parsePricePaise(input.pricePaise), inventory: parseInventory(input.inventory ?? 0), currency: "INR" },
        select: { id: true },
      });
    } else if (input.kind === "agent") {
      const name = requiredText(input.name, "Agent name", 100);
      resourceType = "agent";
      resource = await prisma.cloudAgent.create({
        data: { workspaceId: workspace.id, name, purpose: requiredText(input.purpose, "Agent purpose", 500), provider: ["openai", "anthropic", "google"].includes(String(input.provider)) ? String(input.provider) : "openai" },
        select: { id: true },
      });
    } else {
      return errorResponse("Choose project, product, or agent.", 400);
    }

    await prisma.cloudAuditLog.create({
      data: { workspaceId: workspace.id, action: "CREATE", resourceType, resourceId: resource.id },
    });
    return NextResponse.json({ ok: true, resourceType, id: resource.id }, { status: 201, headers });
  } catch (error) {
    if (error instanceof CloudCommerceValidationError) return errorResponse(error.message, 400);
    if (error instanceof SyntaxError) return errorResponse("Request body must be valid JSON.", 400);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return errorResponse("A resource with this name already exists in this workspace.", 409);
    }
    console.error("Cloud & Commerce resource creation failed:", error);
    return errorResponse("Unable to create the resource. Check database connectivity and migration status.", 503);
  }
}
