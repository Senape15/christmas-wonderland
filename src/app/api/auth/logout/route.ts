import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const supabase = await createClient();

  // Anche il logout via link/API deve disattivare i dispositivi push:
  // il pulsante dell'UI lo fa lato client, ma questa route è un altro
  // punto di uscita e non deve lasciare subscription attive.
  const { data } = await supabase.auth.getUser();
  if (data.user) {
    try {
      const admin = await createAdminClient();
      await admin
        .from("notification_subscriptions")
        .update({ is_active: false })
        .eq("user_id", data.user.id);
    } catch {
      // Un errore delle notifiche non deve mai bloccare il logout.
    }
  }

  const { error } = await supabase.auth.signOut();
  if (error) {
    return NextResponse.json(
      { ok: false, error: "Logout non riuscito. Riprova." },
      { status: 500 }
    );
  }

  const response = NextResponse.redirect(new URL("/login", request.url));
  // @supabase/ssr usa `sb-<project-ref>-auth-token` (e varianti `.0`, `.1`):
  // i vecchi nomi `sb-access-token`/`sb-refresh-token` non esistono.
  for (const cookie of request.cookies?.getAll?.() ?? []) {
    if (/^sb-.*auth-token/.test(cookie.name)) {
      response.cookies.delete(cookie.name);
    }
  }
  return response;
}
