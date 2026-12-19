import { NextResponse } from "next/server";
import { GitHubApiError } from "../../../../../lib/github/commits";
import { assertAllowedGitHubRepository } from "../../../../../lib/github/repository-access";
import {
  listCommitCheckRuns,
  validateCheckRunQuery,
} from "../../../../../lib/github/intelligence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (process.env.GITHUB_INTELLIGENCE_ENABLED !== "true") {
    return NextResponse.json({ error: "GitHub Intelligence is disabled." }, { status: 503, headers });
  }
  const params = new URL(request.url).searchParams;
  try {
    const query = validateCheckRunQuery({
      owner: params.get("owner"),
      repo: params.get("repo"),
      ref: params.get("ref"),
    });
    assertAllowedGitHubRepository(query.owner, query.repo);
    const data = await listCommitCheckRuns(query);
    return NextResponse.json({ provider: "github", dataType: "check_runs", data }, { headers });
  } catch (error) {
    if (error instanceof GitHubApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    return NextResponse.json({ error: "Unable to retrieve GitHub check runs." }, { status: 500, headers });
  }
}
