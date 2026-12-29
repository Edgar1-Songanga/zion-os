"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { resaRequest } from "@/lib/resa/api";
import { resolveResaMediaUrls } from "@/lib/resa/media";

type Profile = {
  id: string;
  display_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  avatar_url?: string | null;
  cover_url?: string | null;
  bio?: string | null;
  country_code?: string | null;
  is_owner: boolean;
  is_following: boolean;
  message_allowed: boolean;
  call_allowed: boolean;
  group_invite_allowed: boolean;
  follow_allowed: boolean;
  private_locked?: boolean;
  viewer_has_blocked?: boolean;
  viewer_has_muted?: boolean;
};
type Content = {
  id: string;
  title?: string | null;
  body?: string | null;
  type?: string | null;
  media_type?: string | null;
  media_url?: string | null;
  created_at: string;
};
type Result = {
  profile: Profile;
  contents: Content[];
  stats: { followers_count: number; following_count: number; publications_count: number; reactions_count: number; comments_count: number; shares_count: number };
};
type ProfileTab = "posts" | "photos" | "videos" | "about";

function initialsFor(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export default function ResaMemberProfile({ userId }: { userId: string }) {
  const [data, setData] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<ProfileTab>("posts");

  const load = useCallback(async () => {
    setLoading(true);
    setData(null);
    setError("");
    try {
      const result = await resaRequest<Result>("/v1/resa/profiles/" + encodeURIComponent(userId));
      const media = await resolveResaMediaUrls(result.contents.filter((item) => !item.media_url && item.media_type).map((item) => item.id));
      setData({
        ...result,
        contents: result.contents.map((item) => ({ ...item, media_url: item.media_url || media[item.id] || null })),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível abrir este perfil.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { void load(); }, [load]);

  async function performProfileAction(action: "follow" | "mute" | "block") {
    if (!data || busy) return;
    const profile = data.profile;
    if (action === "block" && !profile.viewer_has_blocked && !window.confirm("Bloquear este membro? Deixará de ver as suas publicações e as interações entre as duas contas serão impedidas.")) return;
    setBusy(true);
    setError("");
    const active = action === "follow" ? profile.is_following : action === "mute" ? !!profile.viewer_has_muted : !!profile.viewer_has_blocked;
    const endpoint = "/v1/resa/profiles/" + encodeURIComponent(userId) + "/" + action;
    try {
      await resaRequest(endpoint, { method: active ? "DELETE" : "POST" });
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível atualizar esta ligação.");
    } finally {
      setBusy(false);
    }
  }

  const profile = data?.profile;
  const stats = data?.stats;
  const name = profile?.display_name?.trim() || [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() || "Membro RESA";
  const initials = initialsFor(name);
  const items = data?.contents ?? [];
  const visibleContents = tab === "photos"
    ? items.filter((item) => item.media_type === "image")
    : tab === "videos"
      ? items.filter((item) => ["video", "short_video"].includes(item.media_type || "") || ["video", "short_video"].includes(item.type || ""))
      : items;

  if (loading) return <main className="mx-auto max-w-5xl p-4 sm:p-8"><div className="animate-pulse overflow-hidden rounded-[32px] border border-slate-200 bg-white"><div className="h-48 bg-slate-100 sm:h-64" /><div className="p-8"><div className="h-20 w-20 rounded-3xl bg-slate-100" /><div className="mt-5 h-6 w-48 rounded bg-slate-100" /><div className="mt-3 h-4 w-72 rounded bg-slate-100" /></div></div></main>;
  if (!data || !profile) return <main className="mx-auto max-w-4xl p-4 sm:p-8"><div role="alert" className="rounded-3xl border border-slate-200 bg-white p-8"><h1 className="text-xl font-semibold text-slate-900">Perfil indisponível</h1><p className="mt-2 text-sm text-slate-600">{error || "Este perfil não está disponível para a sua conta."}</p><Link href="/resa" className="mt-5 inline-flex rounded-xl bg-[#0C1A3D] px-4 py-2 text-sm font-semibold text-white">Voltar ao RESA</Link></div></main>;

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-3 pb-12 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/resa" className="text-sm font-semibold text-slate-500 transition hover:text-[#0C1A3D]">← Voltar ao RESA</Link>
        {profile.is_owner && <div className="flex flex-wrap items-center gap-3"><Link href="/resa/blocked" className="text-xs font-semibold text-slate-500 hover:text-[#0C1A3D]">Bloqueadas</Link><Link href="/resa/muted" className="text-xs font-semibold text-slate-500 hover:text-[#0C1A3D]">Silenciadas</Link><Link href="/profile" className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0C1A3D] hover:bg-slate-50">Editar identidade ↗</Link></div>}
      </div>

      <section className="overflow-hidden rounded-[30px] border border-slate-200/80 bg-white shadow-[0_24px_80px_rgba(12,26,61,0.09)]">
        <div className="relative h-44 overflow-hidden bg-[#08152e] sm:h-60 lg:h-72">
          {profile.cover_url ? (
            <img src={profile.cover_url} alt={`Imagem de capa de ${name}`} className="absolute inset-0 z-0 h-full w-full object-cover object-center" />
          ) : (
            <div className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_78%_18%,rgba(76,157,255,0.36),transparent_32%),radial-gradient(ellipse_at_14%_90%,rgba(37,99,235,0.32),transparent_42%),linear-gradient(120deg,#071326_0%,#10284a_52%,#173d68_100%)]" />
          )}
          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#061326]/80 via-[#061326]/10 to-[#061326]/5" />
          <div className="pointer-events-none absolute inset-0 z-10 opacity-[0.14]" style={{ backgroundImage: "linear-gradient(135deg,transparent 0%,rgba(255,255,255,.22) 48%,transparent 49%)", backgroundSize: "52px 52px" }} />
          <div className="absolute bottom-5 left-6 right-6 z-20 flex items-end justify-between gap-3 sm:bottom-7 sm:left-9 sm:right-9">
            <div><span className="inline-flex rounded-full border border-white/20 bg-[#071326]/35 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.24em] text-white/90 backdrop-blur-xl">RESA · Identidade</span></div>
            <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-white/75">Perfil pessoal</span>
          </div>
        </div>

        <div className="px-5 pb-5 sm:px-9 sm:pb-8">
          <div className="-mt-12 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 items-end gap-4">
              <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[26px] border-[5px] border-white bg-gradient-to-br from-[#dce8f6] to-[#a9bfd9] text-2xl font-bold text-[#10284a] shadow-xl sm:h-32 sm:w-32 sm:rounded-[32px] sm:text-3xl">
                {profile.avatar_url ? <img src={profile.avatar_url} alt={name} className="h-full w-full object-cover" /> : initials}
              </div>
              <div className="min-w-0 pb-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#9a7836]">Perfil pessoal</p>
                <h1 className="mt-1 truncate text-2xl font-semibold tracking-[-0.04em] text-[#0C1A3D] sm:text-3xl">{name}</h1>
                {profile.country_code && <p className="mt-1 text-xs font-medium text-slate-400">{profile.country_code}</p>}
              </div>
            </div>
            {!profile.is_owner && <div className="flex flex-wrap gap-2 sm:pb-1">
              {!profile.viewer_has_blocked && profile.follow_allowed && <button type="button" disabled={busy} onClick={() => void performProfileAction("follow")} className="rounded-xl bg-[#10284a] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/10 transition hover:bg-[#1b416e] disabled:opacity-50">{busy ? "A actualizar…" : profile.is_following ? "A seguir ✓" : "Seguir perfil"}</button>}
              {!profile.viewer_has_blocked && profile.message_allowed && <Link href={"/resa/messages?to=" + encodeURIComponent(userId)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#10284a] transition hover:bg-slate-50">Mensagem</Link>}
              {!profile.viewer_has_blocked && profile.call_allowed && <Link href={"/resa/messages?to=" + encodeURIComponent(userId) + "&call=audio"} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-[#10284a] transition hover:bg-slate-50">Ligar</Link>}
            </div>}
          </div>

          {profile.bio && <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-7 text-slate-600">{profile.bio}</p>}
          <div className="mt-7 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-6 sm:grid-cols-3 xl:grid-cols-6">
            {([
              ["Seguidores", stats?.followers_count ?? 0, "Comunidade"],
              ["A seguir", stats?.following_count ?? 0, "Ligações"],
              ["Publicações", stats?.publications_count ?? 0, "Mural"],
              ["Reacções", stats?.reactions_count ?? 0, "Impacto"],
              ["Comentários", stats?.comments_count ?? 0, "Conversas"],
              ["Partilhas", stats?.shares_count ?? 0, "Alcance"],
            ] as [string, number, string][]).map(([label, value, caption], index) => (
              <div key={label} className="group relative overflow-hidden rounded-2xl border border-[#dfe8f3] bg-[linear-gradient(145deg,#ffffff_0%,#f6f9fd_100%)] px-3.5 py-4 shadow-[0_8px_24px_rgba(12,35,68,0.045)] transition duration-300 hover:-translate-y-0.5 hover:border-[#b9cce2] hover:shadow-[0_14px_30px_rgba(12,35,68,0.09)] sm:px-4">
                <span className="absolute right-3 top-3 h-1.5 w-1.5 rounded-full bg-[#79a9d8] opacity-70" />
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums tracking-[-0.045em] text-[#10284a] sm:text-[27px]">{value.toLocaleString("pt-PT")}</p>
                <p className="mt-1 text-[10px] font-medium text-slate-400">{caption}</p>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <span>Identidade RESA</span>
            {profile.private_locked && <span className="rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-800">Perfil privado</span>}
            {profile.is_owner && <span className="font-semibold text-[#9a7836]">Este é o teu perfil</span>}
          </div>
          {profile.private_locked && <p className="mt-4 rounded-2xl border border-amber-100 bg-amber-50/70 px-4 py-3 text-sm leading-6 text-amber-900">Este perfil é privado. As publicações e os detalhes só serão apresentados depois de o pedido de seguimento ser aceite.</p>}
          {profile.viewer_has_blocked && <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">Bloqueaste este membro. As publicações e interacções entre as duas contas estão limitadas.</p>}
          {error && <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>}
          {!profile.is_owner && <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {!profile.viewer_has_blocked && <button type="button" disabled={busy} onClick={() => void performProfileAction("mute")} className="text-xs font-semibold text-slate-500 hover:text-[#0C1A3D] disabled:opacity-50">{profile.viewer_has_muted ? "Reactivar publicações" : "Silenciar perfil"}</button>}
            <button type="button" disabled={busy} onClick={() => void performProfileAction("block")} className="text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50">{profile.viewer_has_blocked ? "Desbloquear perfil" : "Bloquear perfil"}</button>
          </div>}
        </div>

        <nav aria-label="Secções do perfil" className="flex overflow-x-auto border-t border-slate-100 px-3 sm:px-7">
          {([
            ["posts", "Publicações"],
            ["photos", "Fotografias"],
            ["videos", "Vídeos"],
            ["about", "Sobre"],
          ] as [ProfileTab, string][]).map(([key, label]) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={"shrink-0 border-b-2 px-4 py-4 text-xs font-bold transition " + (tab === key ? "border-[#b38a3e] text-[#10284a]" : "border-transparent text-slate-400 hover:text-slate-700")}>{label}</button>
          ))}
        </nav>
      </section>

      {tab === "about" ? (
        <section className="rounded-[28px] border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9a7836]">Identidade</p>
          <h2 className="mt-2 text-xl font-semibold text-[#0C1A3D]">Sobre {name}</h2>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-600">{profile.bio || "Este membro ainda não adicionou uma biografia."}</p>
          {profile.country_code && <p className="mt-4 text-xs text-slate-500">País: {profile.country_code}</p>}
        </section>
      ) : (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3 px-1">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#9a7836]">Mural pessoal</p><h2 className="mt-1 text-xl font-semibold tracking-tight text-[#0C1A3D]">{tab === "photos" ? "Fotografias" : tab === "videos" ? "Vídeos e momentos" : "Publicações"}</h2></div>
            <span className="text-xs text-slate-400">{visibleContents.length} recentes</span>
          </div>
          {visibleContents.length === 0 && <div className="rounded-[26px] border border-dashed border-slate-200 bg-white p-10 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-xl">✦</div><p className="mt-3 text-sm font-semibold text-slate-700">{profile.private_locked ? "Conteúdo reservado" : tab === "photos" ? "Ainda não há fotografias" : tab === "videos" ? "Ainda não há vídeos" : "Ainda não existem publicações"}</p><p className="mt-1 text-xs text-slate-400">{profile.private_locked ? "Segue este perfil para solicitar acesso." : "Quando forem partilhados conteúdos, aparecerão aqui."}</p></div>}
          {visibleContents.map((item) => <article key={item.id} className="overflow-hidden rounded-[26px] border border-slate-200/80 bg-white shadow-[0_12px_40px_rgba(12,26,61,0.045)]">
            <div className="flex items-center gap-3 px-5 py-4">
              <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-slate-100 text-xs font-bold text-[#10284a]">{profile.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : initials}</div>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#10284a]">{name}</p><p className="text-[10px] text-slate-400">{new Date(item.created_at).toLocaleDateString("pt-PT", { day: "numeric", month: "long", year: "numeric" })}</p></div>
              <span className="rounded-full bg-slate-50 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-slate-400">RESA</span>
            </div>
            {(item.title || item.body) && <div className="px-5 pb-4">{item.title && <h3 className="font-semibold text-slate-900">{item.title}</h3>}{item.body && <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-700">{item.body}</p>}</div>}
            {item.media_type === "image" && item.media_url && <img src={item.media_url} alt={item.title || "Imagem publicada"} loading="lazy" className="max-h-[620px] w-full bg-slate-50 object-contain" />}
            {(item.media_type === "video" || item.media_type === "short_video" || item.type === "short_video") && item.media_url && <video src={item.media_url} controls playsInline preload="metadata" className="max-h-[620px] w-full bg-black" />}
          </article>)}
        </section>
      )}
    </main>
  );
}
