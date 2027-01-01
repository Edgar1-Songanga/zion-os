import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";
import PlatformUsersManager from "@/components/admin/PlatformUsersManager";

export const dynamic = "force-dynamic";

type PageProps = { searchParams: Promise<{ page?: string }> };

export default async function PlatformUsersPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const requestedPage = Number(params.page ?? 1);
  const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  const pageSize = 100;
  const offset = (page - 1) * pageSize;
  await requireGlobalAdmin("/admin/users");
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\/+$/, "");
  let users = null;
  let totalCount = 0;
  let canManageAccountStatus = false;
  let error: string | null = null;

  if (!session?.access_token) {
    error = "A sessão administrativa não está disponível. Entre novamente.";
  } else if (!apiUrl) {
    error = "A ligação à API do ZION não está configurada.";
  } else {
    try {
      const response = await fetch(apiUrl + "/v1/admin/users?limit=" + pageSize + "&offset=" + offset, {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      if (!response.ok) {
        error = response.status === 403
          ? "A leitura global dos perfis aguarda a sincronização das permissões administrativas da base de dados."
          : "Não foi possível carregar os utilizadores. Código: " + response.status;
      } else {
        const payload = await response.json();
        users = payload.users ?? [];
        totalCount = Number(payload.total_count ?? users.length);
        canManageAccountStatus = payload.can_manage_platform_accounts === true;
      }
    } catch {
      error = "Não foi possível estabelecer ligação ao backend do ZION.";
    }
  }

  return <PlatformUsersManager users={users} error={error} totalCount={totalCount} page={page} pageSize={pageSize} canManageAccountStatus={canManageAccountStatus} />;
}
