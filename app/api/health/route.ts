import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Liveness: a database round trip and whether GitHub sign-in is enabled.
// Returns no workspace data.
export async function GET() {
  let database = "ok";
  try {
    await db.prepare("SELECT 1").first();
  } catch (e) {
    database = (e instanceof Error ? e.message : "unknown").slice(0, 120);
  }
  let github = false;
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (url && key) {
      const r = await fetch(url + "/auth/v1/settings", {
        headers: { apikey: key },
        cache: "no-store",
      });
      github = !!(await r.json())?.external?.github;
    }
  } catch {
    github = false;
  }
  const ok = database === "ok" && github;
  return Response.json(
    { status: ok ? "ok" : "degraded", database, githubSignIn: github },
    { status: ok ? 200 : 503 },
  );
}
