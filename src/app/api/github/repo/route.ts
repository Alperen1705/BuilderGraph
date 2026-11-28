import { NextResponse } from "next/server";
import { describeFailure, fetchGithubRepoIntel, parseGithubRepoFullName } from "@/lib/github/client";

/**
 * Public GitHub Repository Intelligence endpoint.
 * Works without OAuth; keeps GITHUB_TOKEN strictly server-side and caches responses.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const repoParam = (searchParams.get("repo") ?? "").trim();
  const fullName = parseGithubRepoFullName(repoParam);
  if (!fullName) {
    return NextResponse.json(
      { error: "Provide a valid public GitHub repository (owner/repo or https://github.com/owner/repo)." },
      { status: 400 },
    );
  }

  const result = await fetchGithubRepoIntel(fullName);
  if (!result.ok) {
    const status =
      result.reason === "not_found" ? 404 : result.reason === "rate_limited" ? 429 : 502;
    return NextResponse.json({ error: describeFailure(result) }, { status });
  }

  return NextResponse.json(result.data, {
    headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600" },
  });
}
