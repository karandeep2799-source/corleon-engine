import { NextResponse } from "next/server";
import {
  GitHubArtifactError,
  listPullRequestArtifacts,
  validateArtifactQuery,
} from "../../../../../../../lib/github/pull-request-artifacts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request, context: { params: Promise<{ pullNumber: string }> }) {
  if (process.env.GITHUB_INTELLIGENCE_ENABLED !== "true" || process.env.GITHUB_PULL_REQUEST_ARTIFACTS_ENABLED !== "true") {
    return NextResponse.json({ error: "GitHub pull request artifacts are disabled." }, { status: 503, headers });
  }
  try {
    const { pullNumber } = await context.params;
    const url = new URL(request.url);
    const query = validateArtifactQuery({
      owner: url.searchParams.get("owner"),
      repo: url.searchParams.get("repo"),
      pullNumber,
      page: url.searchParams.get("page"),
      perPage: url.searchParams.get("per_page"),
      commitOid: url.searchParams.get("commit_oid"),
    });
    const data = await listPullRequestArtifacts(query);
    return NextResponse.json({ provider: "github", dataType: "pull-request-artifacts", data }, { headers });
  } catch (error) {
    if (error instanceof GitHubArtifactError) return NextResponse.json({ error: error.message }, { status: error.status, headers });
    return NextResponse.json({ error: "Unable to retrieve pull request artifacts." }, { status: 500, headers });
  }
}
