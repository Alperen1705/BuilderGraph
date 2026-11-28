import { NextResponse } from "next/server";
import { describeFailure, fetchGithubDeveloper, usernameSchema } from "@/lib/github/client";

/** Public JSON proxy for GitHub developer lookups. The GitHub token never leaves the server. */
export async function GET(_req: Request, ctx: { params: Promise<{ username: string }> }) {
  const { username } = await ctx.params;
  const parsed = usernameSchema.safeParse(username);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid username" }, { status: 400 });
  }

  const result = await fetchGithubDeveloper(parsed.data);
  if (!result.ok) {
    const status = result.reason === "not_found" ? 404 : result.reason === "rate_limited" ? 429 : 502;
    return NextResponse.json({ error: describeFailure(result) }, { status });
  }
  return NextResponse.json(result.data, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=600" } });
}
