import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import {
  deletePullRequestArtifact,
  getPullRequestArtifact,
  GitHubArtifactError,
  validateArtifactQuery,
  validateArtifactWrite,
  writePullRequestArtifact,
} from "../../../../../../../../lib/github/pull-request-artifacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

type Context = { params: Promise<{ pullNumber: string; identifier: string }> };

function hasWriteAccess(request: Request): boolean {
  const expected = process.env.CORLEON_GITHUB_ARTIFACTS_ACCESS_TOKEN;
  const supplied = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

function enabled(): boolean {
  return process.env.GITHUB_INTELLIGENCE_ENABLED === "true" &&
    process.env.GITHUB_PULL_REQUEST_ARTIFACTS_ENABLED === "true";
}

function queryFrom(request: Request, params: { pullNumber: string; identifier: string }) {
  const url = new URL(request.url);
  return validateArtifactQuery({
    owner: url.searchParams.get("owner"),
    repo: url.searchParams.get("repo"),
    pullNumber: params.pullNumber,
    identifier: params.identifier,
    page: url.searchParams.get("page"),
    perPage: url.searchParams.get("per_page"),
  });
}

export async function GET(request: Request, context: Context) {
  if (!enabled()) return NextResponse.json({ error: "GitHub pull request artifacts are disabled." }, { status: 503, headers });
  try {
    const data = await getPullRequestArtifact(queryFrom(request, await context.params));
    return NextResponse.json({ provider: "github", dataType: "pull-request-artifact", data }, { headers });
  } catch (error) {
    if (error instanceof GitHubArtifactError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Unable to retrieve pull request artifact." }, { status: 500, headers });
  }
}

export async function PUT(request: Request, context: Context) {
  if (!enabled()) return NextResponse.json({ error: "GitHub pull request artifacts are disabled." }, { status: 503, headers });
  if (!hasWriteAccess(request)) return NextResponse.json({ error: "Artifact write access is not authorized." }, { status: 401, headers });
  try {
    const params = await context.params;
    const query = queryFrom(request, params);
    const payload: unknown = await request.json().catch(() => null);
    const body = validateArtifactWrite(payload, "PUT");
    const data = await writePullRequestArtifact(query, "PUT", body);
    return NextResponse.json({ provider: "github", dataType: "pull-request-artifact", data }, { status: 201, headers });
  } catch (error) {
    if (error instanceof GitHubArtifactError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Unable to create or replace pull request artifact." }, { status: 500, headers });
  }
}

export async function PATCH(request: Request, context: Context) {
  if (!enabled()) return NextResponse.json({ error: "GitHub pull request artifacts are disabled." }, { status: 503, headers });
  if (!hasWriteAccess(request)) return NextResponse.json({ error: "Artifact write access is not authorized." }, { status: 401, headers });
  try {
    const params = await context.params;
    const query = queryFrom(request, params);
    const payload: unknown = await request.json().catch(() => null);
    const body = validateArtifactWrite(payload, "PATCH");
    const data = await writePullRequestArtifact(query, "PATCH", body);
    return NextResponse.json({ provider: "github", dataType: "pull-request-artifact", data }, { headers });
  } catch (error) {
    if (error instanceof GitHubArtifactError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Unable to update pull request artifact." }, { status: 500, headers });
  }
}

export async function DELETE(request: Request, context: Context) {
  if (!enabled()) return NextResponse.json({ error: "GitHub pull request artifacts are disabled." }, { status: 503, headers });
  if (!hasWriteAccess(request)) return NextResponse.json({ error: "Artifact deletion is not authorized." }, { status: 401, headers });
  try {
    await deletePullRequestArtifact(queryFrom(request, await context.params));
    return new Response(null, { status: 204, headers });
  } catch (error) {
    if (error instanceof GitHubArtifactError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Unable to delete pull request artifact." }, { status: 500, headers });
  }
}
