import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";
import PermissionsEditor from "./permissions-editor";
import RoleAccessManager from "@/components/organization/RoleAccessManager";

export const dynamic = "force-dynamic";

type Permission = { id: string; key: string; name: string; description: string | null };
type Role = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  permissions: Permission[];
};

export default async function PlatformPermissionsPage() {
  await requireGlobalAdmin("/admin/permissions");
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\/+$/, "");
  let roles: Role[] | null = null;
  let permissions: Permission[] = [];
  let assignmentCount = 0;
  let error: string | null = null;

  if (!session?.access_token) {
    error = "A sessão administrativa não está disponível. Entre novamente.";
  } else if (!apiUrl) {
    error = "A ligação à API do ZION não está configurada.";
  } else {
    try {
      const response = await fetch(apiUrl + "/v1/admin/access-control", {
        headers: { Authorization: "Bearer " + session.access_token },
        cache: "no-store",
      });
      if (!response.ok) {
        error = response.status === 403
          ? "A conta não tem autorização para consultar a matriz global de permissões."
          : "Não foi possível carregar a matriz de permissões. Código: " + response.status;
      } else {
        const payload = await response.json();
        if (!Array.isArray(payload.roles) || !Array.isArray(payload.permissions)) {
          throw new Error("Resposta incompleta da matriz de permissões.");
        }
        roles = payload.roles;
        permissions = payload.permissions;
        assignmentCount = Number(payload.assignment_count) || 0;
      }
    } catch (reason) {
      error = reason instanceof Error
        ? reason.message
        : "Não foi possível estabelecer ligação ao backend do ZION.";
    }
  }

  return (
    <main className="zion-theme-content min-h-full bg-[#080D18] px-4 py-6 text-white sm:px-7 lg:px-9">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="zion-theme-hero rounded-[26px] border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(203,169,91,.2),transparent_34%),linear-gradient(120deg,#111C30,#0A1020)] p-6 sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-amber-200">ZION OS · GOVERNAÇÃO DE ACESSO</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Funções e permissões</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Matriz global de funções, capacidades e permissões atribuídas. Esta área permite ao Super Admin inspeccionar a configuração efectiva sem confundir funções institucionais com privilégios globais da plataforma.</p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/admin" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white">← Control Centre</Link>
            <Link href="/admin/users" className="rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-xs font-semibold text-amber-100">Directório de utilizadores</Link>
          </div>
        </header>

        {error ? <div role="alert" className="rounded-2xl border border-rose-300/20 bg-rose-300/[.07] p-4 text-sm leading-6 text-rose-100">{error}</div> : null}

        {roles ? <>
          <section className="grid gap-3 sm:grid-cols-3">
            <article className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5"><p className="text-[10px] uppercase tracking-wider text-slate-500">Funções existentes</p><p className="mt-3 text-3xl font-semibold">{roles.length}</p></article>
            <article className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5"><p className="text-[10px] uppercase tracking-wider text-slate-500">Permissões catalogadas</p><p className="mt-3 text-3xl font-semibold">{permissions.length}</p></article>
            <article className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5"><p className="text-[10px] uppercase tracking-wider text-slate-500">Atribuições função-permissão</p><p className="mt-3 text-3xl font-semibold">{assignmentCount}</p></article>
          </section>

          <PermissionsEditor
            roles={roles}
            permissions={permissions}
            accessToken={session?.access_token ?? ""}
            apiUrl={apiUrl ?? ""}
          />

          <section className="rounded-2xl border border-white/10 bg-white/[.025] p-5">
            <h2 className="text-lg font-semibold text-slate-100">Atribuição de administradores e funções</h2>
            <p className="mt-2 text-sm leading-6 text-slate-400">Escolha a organização, seleccione uma conta membro e atribua-lhe a função institucional. O Super Admin Global pode gerir funções em qualquer organização; as permissões efectivas são aplicadas pela base de dados.</p>
            <RoleAccessManager />
          </section>

          <section className="rounded-2xl border border-white/10 bg-white/[.025] p-5">
            <h2 className="text-sm font-semibold text-slate-200">Integridade e segurança</h2>
            <p className="mt-2 text-xs leading-6 text-slate-400">As alterações são executadas no backend através de uma função transaccional protegida por verificação de Super Admin global. O PostgreSQL valida os identificadores, aplica a alteração de forma idempotente e regista cada mudança efectiva na auditoria. A atribuição de funções a utilizadores é uma operação separada e não é alterada por esta matriz.</p>
          </section>
        </> : null}
      </div>
    </main>
  );
}
