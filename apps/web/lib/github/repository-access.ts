import { GitHubApiError } from "./commits";

const REPOSITORY_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9_.-]{1,100}$/;

export function assertAllowedGitHubRepository(owner: string, repo: string): void {
  const configured = process.env.GITHUB_ALLOWED_REPOSITORIES?.trim();
  if (!configured) {
    throw new GitHubApiError("GitHub repository allowlist is not configured.", 503);
  }

  const entries = configured.split(",").map((entry) => entry.trim()).filter(Boolean);
  if (entries.length === 0 || entries.some((entry) => !REPOSITORY_PATTERN.test(entry))) {
    throw new GitHubApiError("GitHub repository allowlist configuration is invalid.", 503);
  }

  const requested = `${owner}/${repo}`.toLocaleLowerCase("en-US");
  const allowed = entries.some((entry) => entry.toLocaleLowerCase("en-US") === requested);
  if (!allowed) {
    throw new GitHubApiError("This GitHub repository is not enabled for Corleon Intelligence.", 403);
  }
}
