"use client";

import { useMemo, useState } from "react";

type Approval = {
  approval_id: string;
  target: "production";
  plan_sha256: string;
  expires_at: string;
  single_use: true;
};

export default function FrameApprovalPanel({
  accessToken,
  apiUrl,
}: {
  accessToken: string;
  apiUrl: string;
}) {
  const [planHash, setPlanHash] = useState("");
  const [commitSha, setCommitSha] = useState("");
  const [migrationVersions, setMigrationVersions] = useState("");
  const [approval, setApproval] = useState<Approval | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const versions = useMemo(
    () => migrationVersions.split(/[\\s,;]+/).map((value) => value.trim()).filter(Boolean),
    [migrationVersions],
  );
  const valid = /^[a-f0-9]{64}$/.test(planHash)
    && /^[a-f0-9]{40}$/.test(commitSha)
    && versions.length > 0
    && versions.length <= 500
    && versions.every((version) => /^\\d{8}(?:\\d{6})?$/.test(version));

  async function createApproval() {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    setApproval(null);
    try {
      const response = await fetch(apiUrl.replace(/\\/+$/, "") + "/audit/frame/approvals", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          plan_sha256: planHash,
          commit_sha: commitSha,
          project_ref: "wwdchvadowqakvrxcnkz",
          target: "production",
          migration_versions: versions,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(payload?.message || "A API recusou a aprovação Frame. Código: " + response.status);
      }
      if (!payload?.approval_id || payload.plan_sha256 !== planHash || payload.single_use !== true) {
        throw new Error("A resposta da API não corresponde à aprovação esperada. Não prossigas.");
      }
      setApproval(payload as Approval);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível criar a aprovação Frame.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="zion-theme-content min-h-full min-w-0 overflow-x-hidden bg-[#080D18] px-3 py-4 text-white sm:px-7 sm:py-6 lg:px-9">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="zion-theme-hero rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_85%_0%,rgba(203,169,91,.2),transparent_34%),linear-gradient(120deg,#111C30,#0A1020)] p-5 sm:rounded-[26px] sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[.25em] text-amber-200">ZION OS · FRAME CONTROL</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Migrações de produção</h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-300">Aprovação global, vinculada ao plano exacto de migrações. Esta área não executa SQL nem altera directamente a base de dados.</p>
          <a href="/admin" className="mt-5 inline-flex rounded-xl border border-white/15 bg-white/[.06] px-4 py-2.5 text-xs font-semibold text-white">← Voltar ao Control Centre</a>
        </header>

        <section className="rounded-2xl border border-amber-300/20 bg-amber-300/[.06] p-4 sm:p-5">
          <h2 className="text-sm font-semibold text-amber-100">Antes de aprovar</h2>
          <p className="mt-2 text-sm leading-6 text-slate-300">Executa primeiro o modo <strong>plan</strong> no workflow Frame do GitHub. Usa exclusivamente o hash, o commit e a lista completa de versões apresentados pelo plano bem-sucedido desse mesmo commit. Não reutilizes dados de uma execução anterior.</p>
          <a href="https://github.com/Edgar1-Songanga/zion-os/actions/workflows/frame-production-migrations.yml" target="_blank" rel="noreferrer" className="mt-3 inline-flex text-sm font-semibold text-amber-200 underline decoration-amber-200/40 underline-offset-4">Abrir workflow Frame no GitHub ↗</a>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[.045] p-5 sm:p-7">
          <div className="mb-5">
            <h2 className="text-lg font-semibold">Aprovação do plano</h2>
            <p className="mt-1 text-xs leading-5 text-slate-400">Projecto de destino: wwdchvadowqakvrxcnkz · Ambiente: production</p>
          </div>
          <div className="grid gap-4">
            <label className="grid gap-2 text-xs font-semibold text-slate-300">
              SHA-256 do plano
              <input value={planHash} onChange={(event) => setPlanHash(event.target.value.trim().toLowerCase())} spellCheck={false} autoComplete="off" placeholder="64 caracteres hexadecimais" className="min-w-0 rounded-xl border border-white/15 bg-black/25 px-3 py-3 font-mono text-xs text-white outline-none focus:border-amber-200/60" />
            </label>
            <label className="grid gap-2 text-xs font-semibold text-slate-300">
              Commit SHA da main
              <input value={commitSha} onChange={(event) => setCommitSha(event.target.value.trim().toLowerCase())} spellCheck={false} autoComplete="off" placeholder="40 caracteres hexadecimais" className="min-w-0 rounded-xl border border-white/15 bg-black/25 px-3 py-3 font-mono text-xs text-white outline-none focus:border-amber-200/60" />
            </label>
            <label className="grid gap-2 text-xs font-semibold text-slate-300">
              Versões completas das migrações (separadas por linha, espaço ou vírgula)
              <textarea value={migrationVersions} onChange={(event) => setMigrationVersions(event.target.value)} spellCheck={false} rows={7} placeholder={"20270101030000\n20270101040000\n20270101050000"} className="min-w-0 resize-y rounded-xl border border-white/15 bg-black/25 px-3 py-3 font-mono text-xs leading-6 text-white outline-none focus:border-amber-200/60" />
              <span className="font-normal text-slate-500">{versions.length} versões introduzidas · máximo 500</span>
            </label>
            <button type="button" disabled={!valid || busy || !accessToken || !apiUrl} onClick={createApproval} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-amber-200/30 bg-amber-200/10 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-200/15 disabled:cursor-not-allowed disabled:opacity-40">
              {busy ? "A validar e aprovar…" : "Aprovar plano exacto"}
            </button>
            <p className="text-xs leading-5 text-slate-500">A aprovação exige sessão global Super Admin válida. É de utilização única e expira em 15 minutos. A execução continua dependente da revisão independente do GitHub Environment.</p>
          </div>
        </section>

        {error ? <div role="alert" className="rounded-xl border border-rose-300/25 bg-rose-300/[.07] p-4 text-sm leading-6 text-rose-100">{error}</div> : null}
        {approval ? (
          <section className="rounded-2xl border border-emerald-300/25 bg-emerald-300/[.06] p-5 sm:p-7">
            <p className="text-[10px] font-bold uppercase tracking-[.2em] text-emerald-200">Aprovação criada</p>
            <h2 className="mt-2 text-lg font-semibold text-white">ID de aprovação de utilização única</h2>
            <p className="mt-2 break-all rounded-xl border border-white/10 bg-black/25 p-3 font-mono text-sm text-emerald-100">{approval.approval_id}</p>
            <p className="mt-3 text-xs leading-5 text-slate-300">Expira em {new Date(approval.expires_at).toLocaleString("pt-AO")}. Usa este ID apenas no campo <code>approval_id</code> do workflow execute, juntamente com o mesmo hash do plano.</p>
            <button type="button" onClick={() => navigator.clipboard.writeText(approval.approval_id)} className="mt-4 rounded-xl border border-emerald-200/25 px-4 py-2.5 text-xs font-semibold text-emerald-100">Copiar ID</button>
          </section>
        ) : null}
      </div>
    </main>
  );
}
