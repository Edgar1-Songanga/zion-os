"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type Permission = { id: string; key: string; name: string; description: string | null };
type Role = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  is_system: boolean;
  permissions: Permission[];
};

export default function PermissionsEditor({
  roles,
  permissions,
  accessToken,
  apiUrl,
}: {
  roles: Role[];
  permissions: Permission[];
  accessToken: string;
  apiUrl: string;
}) {
  const router = useRouter();
  const [assignments, setAssignments] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const role of roles) for (const permission of role.permissions) {
      initial[role.id + ":" + permission.id] = true;
    }
    return initial;
  });
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [filter, setFilter] = useState("");

  const visiblePermissions = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase();
    return query
      ? permissions.filter((permission) =>
          (permission.name + " " + permission.key + " " + (permission.description ?? "")).toLocaleLowerCase().includes(query))
      : permissions;
  }, [permissions, filter]);

  async function change(role: Role, permission: Permission, enabled: boolean) {
    const key = role.id + ":" + permission.id;
    if (!window.confirm(
      (enabled ? "Conceder" : "Revogar") + " a permissão “" + permission.name +
      "” à função “" + role.name + "”?\n\nEsta alteração é GLOBAL e afecta todas as instituições que utilizem esta função."
    )) return;

    setPending(key);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch(apiUrl + "/v1/admin/access-control/permission", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + accessToken,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          role_id: role.id,
          permission_id: permission.id,
          enabled,
        }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(response.status === 403
          ? "A operação foi recusada: a sessão não tem autoridade global."
          : "Não foi possível guardar a alteração. Código: " + response.status);
      }
      setAssignments((current) => ({ ...current, [key]: enabled }));
      setSuccess(payload?.changed
        ? "Permissão " + (enabled ? "concedida" : "revogada") + " e registada na auditoria."
        : "A matriz já tinha este estado. Não foi necessária alteração.");
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Falha inesperada ao actualizar a matriz.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="zion-theme-card rounded-2xl border border-white/10 bg-white/[.045] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Matriz global de acesso</h2>
          <p className="mt-1 text-sm text-slate-400">Altere as permissões de cada função. Cada operação é validada no PostgreSQL e auditada.</p>
        </div>
        <span className="rounded-full border border-amber-200/25 bg-amber-200/[.07] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-amber-100">Super Admin</span>
      </div>

      <div role="alert" className="mt-4 rounded-xl border border-amber-200/20 bg-amber-200/[.06] p-4 text-xs leading-6 text-amber-100">
        Atenção: esta matriz é global, não pertence a uma igreja específica. Uma alteração pode modificar o acesso de todas as instituições que usam a função seleccionada. Confirme cuidadosamente cada operação.
      </div>

      <label className="mt-5 block">
        <span className="text-xs font-medium text-slate-300">Pesquisar permissões</span>
        <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Nome, chave ou descrição..."
          className="mt-2 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-amber-200/50" />
      </label>

      {error ? <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-300/[.07] p-3 text-sm text-rose-100">{error}</p> : null}
      {success ? <p role="status" className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/[.06] p-3 text-sm text-emerald-100">{success}</p> : null}

      <div className="mt-5 space-y-4">
        {roles.map((role) => (
          <article key={role.id} className="rounded-2xl border border-white/[.08] bg-black/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-100">{role.name}</h3>
                <p className="mt-1 font-mono text-[10px] text-slate-500">{role.key}</p>
                {role.description ? <p className="mt-2 text-xs leading-5 text-slate-400">{role.description}</p> : null}
              </div>
              <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-400">
                {role.is_system ? "Função de sistema" : "Função personalizada"}
              </span>
            </div>
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {visiblePermissions.map((permission) => {
                const key = role.id + ":" + permission.id;
                const enabled = Boolean(assignments[key]);
                const busy = pending === key;
                return (
                  <label key={permission.id} className={"flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition " +
                    (enabled ? "border-emerald-300/20 bg-emerald-300/[.05]" : "border-white/[.07] bg-white/[.02]") +
                    (busy ? " opacity-60" : "")}>
                    <input type="checkbox" checked={enabled} disabled={pending !== null}
                      onChange={(event) => change(role, permission, event.target.checked)}
                      className="mt-1 h-4 w-4 accent-amber-300" />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-100">{permission.name}</span>
                      <span className="mt-1 block break-all font-mono text-[10px] text-slate-500">{permission.key}</span>
                      {permission.description ? <span className="mt-1 block text-[11px] leading-5 text-slate-400">{permission.description}</span> : null}
                      {busy ? <span className="mt-1 block text-[10px] text-amber-200">A guardar…</span> : null}
                    </span>
                  </label>
                );
              })}
            </div>
          </article>
        ))}
        {!visiblePermissions.length ? <p className="rounded-xl border border-white/10 p-5 text-center text-sm text-slate-400">Nenhuma permissão corresponde à pesquisa.</p> : null}
      </div>
    </section>
  );
}
