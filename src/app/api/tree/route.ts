import type { NextRequest } from "next/server";
import { createRateLimiter, rateLimit } from "@/lib/rateLimit";
import { treeQuerySchema } from "@/lib/schemas";
import { fetchRepoTree } from "@/lib/tools/getRepoTree";

const limiter = createRateLimiter(30, 10 * 60_000);

/** GET /api/tree?owner=&repo=&ref=<sha> → the filtered tree, for opening a shared tour without an AI call. */
export async function GET(req: NextRequest) {
  const limited = rateLimit(req, limiter);
  if (limited) return limited;
  const parsed = treeQuerySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return new Response("That tour link isn't valid.", { status: 400 });
  const { owner, repo, ref } = parsed.data;
  try {
    return Response.json(await fetchRepoTree(owner, repo, ref), {
      headers: { "cache-control": "private, max-age=300" },
    });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "Couldn't reach GitHub.", { status: 502 });
  }
}
