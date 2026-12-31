"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

type PlatformUser = {
  id: string;
  display_name: string;
  created_at: string;
  verification_status: string;
  verification_type: string | null;
  is_founder: boolean;
};

const statusLabels: Record<string, string> = {
  verified: "<LocalizedText text="Verificado" contentType="ui" />",
  pending: "<LocalizedText text="Em verificação" contentType="ui" />",
  rejected: "<LocalizedText text="Rejeitado" contentType="ui" />",
  suspended: "<LocalizedText text="Suspenso" contentType="ui" />",
  not_verified: "<LocalizedText text="Não verificado" contentType="ui" />",
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-AO", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
}

function shortId(value: string) {
  return value.slice(0, 8) + "…" + value.slice(-4);
}

export default function PlatformUsersManager({ users, error }: { users: PlatformUser[] | null; error: string | null }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return (users ?? []).filter((user) => {
      const matchesText = !term || user.display_name.toLocaleLowerCase().includes(term) || user.id.toLowerCase().includes(term);
      const matchesStatus = status === "all" || user.verification_status === status;
      return matchesText && matchesStatus;
    });
  }, [users, search, status]);

  return (
    <main className="min-h-full bg-[#080D18] px-4 py-6 text-white sm:px-7 lg:px-9">
      <div className="mx-auto max-w-[1400px] space-y-6">
        <header className="rounded-[26px] border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(203,169,91,.2),transparent_34%),linear-gradient(120deg,#111C30,#0A1020)] p-6 sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-amber-200">ZION OS · PLATFORM IDENTITY</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl"><LocalizedText text="Utilizadores da plataforma" contentType="ui" /></h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300"><LocalizedText text="Consulta os perfis registados, acompanha o estado de verificação e encaminha operações de segurança para os fluxos administrativos existentes." contentType="ui" /></p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href="/admin" className="rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white">← Control Centre</Link>
            <Link href="/admin/verification" className="rounded-xl border border-amber-200/25 bg-amber-200/10 px-4 py-2.5 text-xs font-semibold text-amber-100">Pedidos de verificação</Link>
          </div>
        </header>

        {error ? <div role="alert" className="rounded-2xl border border-amber-300/20 bg-amber-300/[.07] p-4 text-sm leading-6 text-amber-100">{error}</div> : null}

        <section className="rounded-2xl border border-white/10 bg-white/[.045] p-5 backdrop-blur-xl sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><p className="text-[10px] font-semibold uppercase tracking-[.16em] text-slate-400"><LocalizedText text="Directório global" contentType="ui" /></p><h2 className="mt-2 text-xl font-semibold"><LocalizedText text="Perfis registados" contentType="ui" /> <span className="ml-2 text-sm font-normal text-slate-500">{users ? users.length : "—"}</span></h2></div>
            <div className="flex flex-wrap gap-2">
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="<LocalizedText text="Pesquisar nome ou UUID" contentType="ui" />" aria-label="<LocalizedText text="Pesquisar utilizadores" contentType="ui" />" className="min-w-56 rounded-xl border border-white/10 bg-black/20 px-3 py-2.5 text-sm text-white outline-none placeholder:text-slate-500 focus:border-amber-200/50" />
              <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="<LocalizedText text="Filtrar por verificação" contentType="ui" />" className="rounded-xl border border-white/10 bg-[#111827] px-3 py-2.5 text-sm text-slate-200">
                <option value="all">Todos os estados</option>
                <option value="not_verified">Não verificados</option>
                <option value="pending">Em verificação</option>
                <option value="verified">Verificados</option>
                <option value="rejected">Rejeitados</option>
                <option value="suspended">Suspensos</option>
              </select>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead><tr className="border-b border-white/10 text-[10px] uppercase tracking-[.14em] text-slate-500"><th className="px-3 py-3 font-semibold">Utilizador</th><th className="px-3 py-3 font-semibold">Estado de verificação</th><th className="px-3 py-3 font-semibold">Registado em</th><th className="px-3 py-3 text-right font-semibold">Operações</th></tr></thead>
              <tbody>
                {filtered.map((user) => (
                  <tr key={user.id} className="border-b border-white/[.06] last:border-0 hover:bg-white/[.025]">
                    <td className="px-3 py-4"><p className="text-sm font-semibold text-slate-100">{user.display_name}</p><p className="mt-1 font-mono text-[10px] text-slate-500">{shortId(user.id)}</p>{user.is_founder ? <span className="mt-2 inline-flex rounded-full border border-amber-200/20 bg-amber-200/10 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-amber-100"><LocalizedText text="Fundador" contentType="ui" /></span> : null}</td>
                    <td className="px-3 py-4"><span className="inline-flex rounded-full border border-white/10 bg-white/[.05] px-2.5 py-1 text-[10px] font-semibold text-slate-300">{statusLabels[user.verification_status] ?? user.verification_status}</span>{user.verification_type ? <p className="mt-1 text-[10px] text-slate-500">{user.verification_type}</p> : null}</td>
                    <td className="px-3 py-4 text-xs text-slate-400">{formatDate(user.created_at)}</td>
                    <td className="px-3 py-4"><div className="flex justify-end gap-2"><Link href={"/admin/moderation/account-sanctions?userId=" + encodeURIComponent(user.id)} className="rounded-lg border border-rose-300/20 bg-rose-300/[.06] px-3 py-2 text-[10px] font-semibold text-rose-100 hover:bg-rose-300/10">Restringir conta</Link><Link href="/admin/verification" className="rounded-lg border border-amber-200/20 bg-amber-200/[.06] px-3 py-2 text-[10px] font-semibold text-amber-100 hover:bg-amber-200/10">Verificação</Link></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filtered.length ? <p className="py-10 text-center text-sm text-slate-500">{users?.length ? "<LocalizedText text="Nenhum utilizador corresponde aos filtros." contentType="ui" />" : "<LocalizedText text="Não existem perfis para apresentar ou os dados ainda não estão acessíveis." contentType="ui" />"}</p> : null}
          </div>
          <p className="mt-4 border-t border-white/[.07] pt-4 text-[10px] leading-5 text-slate-500"><LocalizedText text="Esta lista utiliza os perfis da base de dados ZION. Não apresenta e-mails nem dados de autenticação sensíveis. As restrições são executadas pelo serviço de moderação e ficam sujeitas a fundamentação e auditoria." contentType="ui" /></p>
        </section>
      </div>
    </main>
  );
}
