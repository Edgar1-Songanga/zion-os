"use client";

import { LocalizedText } from "@/components/i18n/LocalizedText";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/components/i18n";
import Link from "next/link";

type PlatformUser = {
  id: string;
  display_name: string;
  full_name: string | null;
  created_at: string;
  verification_status: string;
  verification_type: string | null;
  is_founder: boolean;
  platform_status: "active"|"suspended"|"disabled";
  platform_status_reason: string|null;
  platform_suspended_until: string|null;
};

const statusLabels: Record<string, string> = {
  verified: "Verificado",
  pending: "Em verificação",
  rejected: "Rejeitado",
  suspended: "Suspenso",
  not_verified: "Não verificado",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

export default function PlatformUsersManager({ users, error, totalCount, page, pageSize, canManageAccountStatus }: { users: PlatformUser[] | null; error: string | null; totalCount: number; page: number; pageSize: number; canManageAccountStatus: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const supabase = createClient();
  const [editingStatusFor, setEditingStatusFor] = useState<string|null>(null);
  const [draftStatus, setDraftStatus] = useState<"active"|"suspended"|"disabled">("suspended");
  const [draftReason, setDraftReason] = useState("");
  const [draftUntil, setDraftUntil] = useState("");
  const [savingStatus, setSavingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string|null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [accountStatusFilter, setAccountStatusFilter] = useState("all");
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (users ?? []).filter((user) => {
      const matchesText = !term || user.display_name.toLocaleLowerCase().includes(term) || (user.full_name ?? "").toLocaleLowerCase().includes(term);
      const matchesStatus = status === "all" || user.verification_status === status;
      const matchesAccountStatus = accountStatusFilter === "all" || user.platform_status === accountStatusFilter;
      return matchesText && matchesStatus && matchesAccountStatus;
    });
  }, [users, search, status, accountStatusFilter]);

  async function savePlatformStatus(userId: string) {
    if (draftReason.trim().length < 10) {
      setStatusError("A fundamentação deve ter pelo menos 10 caracteres.");
      return;
    }
    const confirmed = window.confirm(
      draftStatus === "active"
        ? "Confirmas a reactivação global desta conta?"
        : draftStatus === "disabled"
          ? "Confirmas a desactivação global desta conta? O utilizador perderá acesso ao ZION OS e ao RESA."
          : "Confirmas a suspensão global desta conta? O utilizador perderá acesso ao ZION OS e ao RESA."
    );
    if (!confirmed) return;
    setSavingStatus(true);
    setStatusError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const apiUrl = process.env.NEXT_PUBLIC_ZION_API_URL?.replace(/\/+$/, "");
      if (!session?.access_token || !apiUrl) throw new Error("Sessão administrativa ou API indisponível.");
      const response = await fetch(apiUrl + "/v1/admin/users/" + encodeURIComponent(userId) + "/account-status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token },
        body: JSON.stringify({
          status: draftStatus,
          reason: draftReason.trim(),
          suspended_until: draftStatus === "suspended" && draftUntil ? new Date(draftUntil).toISOString() : null,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "Não foi possível actualizar o estado global da conta.");
      setEditingStatusFor(null);
      setDraftReason("");
      setDraftUntil("");
      router.refresh();
    } catch (cause) {
      setStatusError(cause instanceof Error ? cause.message : "Falha ao actualizar a conta.");
    } finally {
      setSavingStatus(false);
    }
  }

  return (
    <main className="zion-theme-content min-h-full bg-[#080D18] px-4 py-6 text-white sm:px-7 lg:px-9">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header className="zion-theme-hero rounded-[26px] border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(203,169,91,.2),transparent_34%),linear-gradient(120deg,#111C30,#0A1020)] p-6 sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-amber-200">ZION OS · PLATFORM IDENTITY</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"><LocalizedText text="Utilizadores da plataforma" contentType="ui" /></h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300"><LocalizedText text="Consulta os perfis registados, acompanha o estado de verificação e encaminha operações de segurança para os fluxos administrativos existentes." contentType="ui" /></p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/admin" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white">← Control Centre</Link>
            <Link href="/admin/verification" className="rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-xs font-semibold text-amber-100">Pedidos de verificação</Link>
          </div>
        </header>

        {error ? <div role="alert" className="rounded-2xl border border-amber-300/20 bg-amber-300/[.07] p-4 text-sm leading-6 text-amber-100">{error}</div> : null}

        <section className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5 backdrop-blur-xl sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Directório global" contentType="ui" /></p><h2 className="mt-2 text-xl font-semibold">Perfis registados <span className="ml-2 text-sm font-normal text-slate-500">{users ? totalCount.toLocaleString("pt-AO") : "—"}</span></h2></div>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("usersSearchPlaceholder")} aria-label={t("usersSearchLabel")} className="min-w-56 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-200/50" />
              <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label={t("usersFilterLabel")} className="rounded-xl border border-white/10 bg-[#111827] px-3 py-2.5 text-sm text-slate-200">
                <option value="all">Todos os estados</option>
                <option value="not_verified">Não verificados</option>
                <option value="pending">Em verificação</option>
                <option value="verified">Verificados</option>
                <option value="rejected">Rejeitados</option>
                <option value="suspended">Suspensos</option>
              </select>
              <select value={accountStatusFilter} onChange={(event) => setAccountStatusFilter(event.target.value)} aria-label="Filtrar estado global da conta" className="rounded-xl border border-white/10 bg-[#111827] px-3 py-2.5 text-sm text-slate-200">
                <option value="all">Todas as contas</option>
                <option value="active">Activas globalmente</option>
                <option value="suspended">Suspensas globalmente</option>
                <option value="disabled">Desactivadas globalmente</option>
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left">
              <thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-[.14em] text-slate-500"><th className="px-3 py-3 font-semibold">Utilizador</th><th className="px-3 py-3 font-semibold">Verificação</th><th className="px-3 py-3 font-semibold">Estado global</th><th className="px-3 py-3 font-semibold">Registado em</th><th className="px-3 py-3 text-right font-semibold">Operações</th></tr></thead>
              <tbody>
                {filtered.map((user) => (
                  <Fragment key={user.id}>
                  <tr className="border-b border-white/[.06] last:border-0 hover:bg-white/[.025]">
                    <td className="px-3 py-4"><p className="text-sm font-semibold text-slate-100">{user.full_name || user.display_name}</p>{user.full_name ? <p className="mt-1 text-[11px] text-slate-400">@{user.display_name}</p> : <p className="mt-1 text-[10px] text-amber-200/70">Nome completo não indicado · @{user.display_name}</p>}{user.is_founder ? <span className="mt-2 inline-flex rounded-full border border-amber-200/20 bg-amber-200/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-100"><LocalizedText text="Fundador" contentType="ui" /></span> : null}</td>
                    <td className="px-3 py-4"><span className="inline-flex rounded-full border border-white/10 bg-white/[.05] px-2.5 py-1 text-[10px] font-semibold text-slate-300"><LocalizedText text={statusLabels[user.verification_status] ?? user.verification_status} contentType="ui" /></span>{user.verification_type ? <p className="mt-1 text-[10px] text-slate-500">{user.verification_type}</p> : null}</td>
                    <td className="px-3 py-4"><span className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-semibold ${user.platform_status === "active" ? "border-emerald-300/20 bg-emerald-300/[.06] text-emerald-100" : user.platform_status === "suspended" ? "border-amber-300/20 bg-amber-300/[.06] text-amber-100" : "border-rose-300/20 bg-rose-300/[.06] text-rose-100"}`}>{user.platform_status === "active" ? "Activa" : user.platform_status === "suspended" ? "Suspensa globalmente" : "Desactivada"}</span>{user.platform_status !== "active" && user.platform_status_reason ? <p className="mt-1 max-w-56 text-[10px] leading-4 text-slate-500">{user.platform_status_reason}</p> : null}{user.platform_status === "suspended" && user.platform_suspended_until ? <p className="mt-1 text-[10px] text-slate-500">Até {formatDate(user.platform_suspended_until)}</p> : null}</td>
                    <td className="px-3 py-4 text-xs text-slate-400">{formatDate(user.created_at)}</td>
                    <td className="px-3 py-4"><div className="flex justify-end gap-2"><Link href={"/admin/moderation/account-sanctions?userId=" + encodeURIComponent(user.id)} className="rounded-lg border border-rose-300/20 bg-rose-300/[.06] px-3 py-2 text-[10px] font-semibold text-rose-100 hover:bg-rose-300/10">Restringir no RESA</Link>{canManageAccountStatus&&!user.is_founder?<button type="button" onClick={()=>{setEditingStatusFor(editingStatusFor===user.id?null:user.id);setDraftStatus(user.platform_status==="active"?"suspended":user.platform_status);setDraftReason("");setDraftUntil("");setStatusError(null);}} className="rounded-lg border border-amber-200/20 bg-amber-200/[.06] px-3 py-2 text-[10px] font-semibold text-amber-100 hover:bg-amber-200/10">Estado global</button>:null}<Link href="/admin/verification" className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-2 text-[10px] font-semibold text-slate-200 hover:bg-white/[.08]">Verificação</Link></div></td>
                  </tr>
                  {editingStatusFor===user.id?<tr className="border-b border-amber-200/10 bg-amber-200/[.035]"><td colSpan={5} className="px-4 py-4"><div className="grid gap-3 md:grid-cols-[180px_1fr_220px_auto] md:items-end"><label className="text-xs text-slate-300">Novo estado<select value={draftStatus} onChange={e=>setDraftStatus(e.target.value as "active"|"suspended"|"disabled")} className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2.5 text-sm text-white"><option value="active">Reactivar conta</option><option value="suspended">Suspender globalmente</option><option value="disabled">Desactivar globalmente</option></select></label><label className="text-xs text-slate-300">Fundamentação obrigatória<textarea value={draftReason} onChange={e=>setDraftReason(e.target.value)} minLength={10} maxLength={2000} rows={2} placeholder="Descreve o motivo administrativo (mínimo 10 caracteres)" className="mt-1 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-slate-500"/></label><label className="text-xs text-slate-300">Fim da suspensão (opcional)<input type="datetime-local" disabled={draftStatus!=="suspended"} value={draftUntil} onChange={e=>setDraftUntil(e.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-[#111827] px-3 py-2.5 text-sm text-white disabled:opacity-40"/></label><div className="flex gap-2"><button type="button" disabled={savingStatus||draftReason.trim().length<10} onClick={()=>savePlatformStatus(user.id)} className="rounded-lg bg-amber-200 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-40">{savingStatus?"A guardar…":"Confirmar"}</button><button type="button" onClick={()=>setEditingStatusFor(null)} className="rounded-lg border border-white/10 px-3 py-2.5 text-xs text-slate-300">Cancelar</button></div></div>{statusError?<p role="alert" className="mt-3 text-xs text-rose-200">{statusError}</p>:null}<p className="mt-3 text-[10px] leading-5 text-slate-500">A suspensão ou desactivação global bloqueia o acesso autenticado ao ZION OS e ao RESA. Esta operação não altera funções nem adesões institucionais. O Super Admin está protegido.</p></td></tr>:null}
                  </Fragment>
                ))}
              </tbody>
            </table>
            {!filtered.length ? <p className="py-10 text-center text-sm text-slate-500">{users?.length ? <LocalizedText text="Nenhum utilizador corresponde aos filtros." contentType="ui" /> : <LocalizedText text="Não existem perfis para apresentar ou os dados ainda não estão acessíveis." contentType="ui" />}</p> : null}
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-4">
            <p className="text-xs text-slate-400">Página {page} · {users?.length ?? 0} nesta página · {totalCount.toLocaleString("pt-AO")} perfis no total</p>
            <div className="flex gap-2">
              <Link aria-disabled={page <= 1} href={page <= 2 ? "/admin/users" : "/admin/users?page=" + (page - 1)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${page <= 1 ? "pointer-events-none border-white/5 text-slate-600" : "border-white/15 text-slate-200 hover:bg-white/[.06]"}`}>Anterior</Link>
              <Link aria-disabled={page * pageSize >= totalCount} href={"/admin/users?page=" + (page + 1)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${page * pageSize >= totalCount ? "pointer-events-none border-white/5 text-slate-600" : "border-white/15 text-slate-200 hover:bg-white/[.06]"}`}>Seguinte</Link>
            </div>
          </div>
          <p className="mt-4 border-t border-white/[.07] pt-4 text-[10px] leading-5 text-slate-500"><LocalizedText text="Esta lista utiliza os perfis da base de dados ZION. Não apresenta e-mails nem dados de autenticação sensíveis. As restrições são executadas pelo serviço de moderação e ficam sujeitas a fundamentação e auditoria." contentType="ui" /></p>
        </section>
      </div>
    </main>
  );
}
