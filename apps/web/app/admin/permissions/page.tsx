import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { requireGlobalAdmin } from "@/lib/auth/require-role";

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
  const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\\/+$/, "");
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

          <section className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="text-xl font-semibold">Matriz de acesso</h2><p className="mt-1 text-sm text-slate-400">Cada função apresenta as permissões actualmente associadas na base de dados.</p></div>
              <span className="rounded-full border border-sky-300/20 bg-sky-300/[.07] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">Consulta administrativa</span>
            </div>
            <div className="mt-5 grid gap-3 xl:grid-cols-2">
              {roles.map((role) => (
                <article key={role.id} className="rounded-2xl border border-white/[.08] bg-black/10 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div><h3 className="font-semibold text-slate-100">{role.name}</h3><p className="mt-1 font-mono text-[10px] text-slate-500">{role.key}</p></div>
                    <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400">{role.is_system ? "Função de sistema" : "Função personalizada"}</span>
                  </div>
                  {role.description ? <p className="mt-3 text-xs leading-5 text-slate-400">{role.description}</p> : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {role.permissions.length ? role.permissions.map((permission) => (
                      <span key={permission.id} title={permission.description ?? permission.key} className="rounded-lg border border-emerald-300/15 bg-emerald-300/[.06] px-2.5 py-1.5 text-[10px] text-emerald-100">{permission.name} <span className="ml-1 text-emerald-200/50">{permission.key}</span></span>
                    )) : <p className="text-xs text-slate-500">Nenhuma permissão associada na matriz actual.</p>}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-amber-200/15 bg-amber-200/[.045] p-5">
            <h2 className="text-sm font-semibold text-amber-100">Integridade e segurança</h2>
            <p className="mt-2 text-xs leading-6 text-slate-300">Esta primeira versão apresenta a matriz real em modo de consulta. A atribuição de funções a pessoas e a alteração de permissões não são simuladas nem executadas directamente nesta página. Essas operações exigem fluxos transaccionais com validação de hierarquia, prevenção de auto-elevação, protecção das funções de sistema e registo de auditoria no backend.</p>
          </section>
        </> : null}
      </div>
    </main>
  );
}
