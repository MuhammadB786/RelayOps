import { supabaseServer } from "./supabase/server";

export type AppUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
};

// The signed-in user, verified with Supabase Auth (GitHub sign-in).
export async function getUser(): Promise<AppUser | null> {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const meta = user.user_metadata ?? {};
  const fullName =
    (typeof meta.full_name === "string" && meta.full_name.trim()) ||
    (typeof meta.name === "string" && meta.name.trim()) ||
    null;
  return {
    userId: user.id,
    displayName: fullName ?? meta.user_name ?? user.email,
    email: user.email,
    fullName,
  };
}

export function safeReturnPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  try {
    const url = new URL(value, "https://app.local");
    if (url.origin !== "https://app.local" || url.pathname.startsWith("/auth/"))
      return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}
