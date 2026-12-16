import { NextResponse } from "next/server";
import { GitHubApiError } from "../../../../../lib/github/commits";
import { assertAllowedGitHubRepository } from "../../../../../lib/github/repository-access";
import {
  listPullRequests,
  validateRepositoryQuery,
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
    const query = validateRepositoryQuery({
      owner: params.get("owner"),
      repo: params.get("repo"),
      state: params.get("state"),
      perPage: params.get("per_page"),
    });
    assertAllowedGitHubRepository(query.owner, query.repo);
    const data = await listPullRequests(query);
    return NextResponse.json({ provider: "github", dataType: "pull_requests", data }, { headers });
  } catch (error) {
    if (error instanceof GitHubApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    return NextResponse.json({ error: "Unable to retrieve GitHub pull requests." }, { status: 500, headers });
  }
}
