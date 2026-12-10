import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

// Liveness plus a database round trip. Returns no data.
export async function GET() {
  try {
    await db.prepare("SELECT 1").first();
    return Response.json({ status: "ok", database: "ok" });
  } catch (e) {
    const message = e instanceof Error ? e.message : "unknown";
    return Response.json(
      { status: "degraded", database: message.slice(0, 120) },
      { status: 503 },
    );
  }
}
