import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";
import PlatformControlCentre from "@/components/admin/PlatformControlCentre";

export const dynamic = "force-dynamic";

export default async function Admin() {
  await requireGlobalAdmin("/admin");
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\\/+$/, "");
  let overview = null;
  let error: string | null = null;

  if (!session?.access_token) {
    error = "A sessão administrativa não está disponível. Entre novamente.";
  } else if (!apiUrl) {
    error = "A ligação à API do ZION não está configurada.";
  } else {
    try {
      const response = await fetch(apiUrl + "/api/v1/admin/overview", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      if (!response.ok) {
        error = response.status === 403
          ? "O acesso aos dados globais aguarda a sincronização das permissões administrativas da base de dados."
          : "Não foi possível carregar os indicadores do backend. Código: " + response.status;
      } else {
        overview = await response.json();
      }
    } catch {
      error = "Não foi possível estabelecer ligação ao backend do ZION.";
    }
  }

  return <PlatformControlCentre overview={overview} error={error} />;
}
