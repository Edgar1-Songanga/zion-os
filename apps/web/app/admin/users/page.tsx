import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";
import PlatformUsersManager from "@/components/admin/PlatformUsersManager";

export const dynamic = "force-dynamic";

export default async function PlatformUsersPage() {
  await requireGlobalAdmin("/admin/users");
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\/+$/, "");
  let users = null;
  let error: string | null = null;

  if (!session?.access_token) {
    error = "A sessão administrativa não está disponível. Entre novamente.";
  } else if (!apiUrl) {
    error = "A ligação à API do ZION não está configurada.";
  } else {
    try {
      const response = await fetch(apiUrl + "/api/v1/admin/users?limit=200", {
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
      }
    } catch {
      error = "Não foi possível estabelecer ligação ao backend do ZION.";
    }
  }

  return <PlatformUsersManager users={users} error={error} />;
}
