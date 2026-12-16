import { NextResponse } from "next/server";
import {
  GitHubApiError,
  listRepositoryCommits,
  validateCommitQuery,
} from "../../../../../lib/github/commits";
import { assertAllowedGitHubRepository } from "../../../../../lib/github/repository-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (process.env.GITHUB_INTELLIGENCE_ENABLED !== "true") {
    return NextResponse.json(
      { error: "GitHub Intelligence is disabled." },
      { status: 503, headers: responseHeaders },
    );
  }

  const url = new URL(request.url);
  try {
    const query = validateCommitQuery({
      owner: url.searchParams.get("owner"),
      repo: url.searchParams.get("repo"),
      sha: url.searchParams.get("sha"),
      path: url.searchParams.get("path"),
      author: url.searchParams.get("author"),
      since: url.searchParams.get("since"),
      until: url.searchParams.get("until"),
      page: url.searchParams.get("page"),
      perPage: url.searchParams.get("per_page"),
    });
    assertAllowedGitHubRepository(query.owner, query.repo);
    const data = await listRepositoryCommits(query);
    return NextResponse.json(
      { provider: "github", dataType: "commits", data },
      { headers: responseHeaders },
    );
  } catch (error) {
    if (error instanceof GitHubApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: responseHeaders });
    }
    return NextResponse.json(
      { error: "Unable to retrieve GitHub commits." },
      { status: 500, headers: responseHeaders },
    );
  }
}
