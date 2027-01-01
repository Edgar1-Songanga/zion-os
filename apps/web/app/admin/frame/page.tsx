import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";
import FrameApprovalPanel from "@/components/admin/FrameApprovalPanel";

export const dynamic = "force-dynamic";

export default async function FrameAdminPage() {
  await requireGlobalAdmin("/admin/frame");
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\\/+$/, "") ?? "";

  return (
    <FrameApprovalPanel
      accessToken={session?.access_token ?? ""}
      apiUrl={apiUrl}
    />
  );
}
