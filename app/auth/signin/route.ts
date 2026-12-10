import { NextResponse } from "next/server";
import { safeReturnPath } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeReturnPath(url.searchParams.get("return_to"));
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "github",
    options: {
      redirectTo: `${url.origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error || !data.url)
    return NextResponse.redirect(`${url.origin}/?auth_error=signin`);
  return NextResponse.redirect(data.url);
}
