"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { resaRequest } from "@/lib/resa/api";
import { createClient } from "@/lib/supabase/client";
import ResaSocialNetwork from "@/components/resa/social/ResaSocialNetwork";
import YouthPersonalJourney from "@/components/youth/dashboard/YouthPersonalJourney";
import VerificationCenter from "@/components/profile/verification/VerificationCenter";

type Profile = {
  id: string;
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  cover_url: string | null;
  cover_path?: string | null;
  verification_status?: string | null;
  is_founder?: boolean;
  bio: string | null;
  country_code: string | null;
  locale: string;
  timezone: string;
};

const emptyProfile: Profile = {
  id: "", display_name: "", first_name: "", last_name: "", avatar_url: "", cover_url: "",
  bio: "", country_code: "", locale: "pt", timezone: "UTC",
};

export default function ProfilePage() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [email, setEmail] = useState("");
  const [verified, setVerified] = useState(false);
  const [isFounder, setIsFounder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [coverPreview, setCoverPreview] = useState("");
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    Promise.allSettled([
      resaRequest<Profile>("/v1/identity/profile"),
      supabase.auth.getUser(),
      resaRequest<{ verification_status: string; is_founder?: boolean }>("/v1/identity/verification"),
    ])
      .then(([profileResult, userResult, identityResult]) => {
        if (!active) return;
        const errors: string[] = [];
        if (profileResult.status === "fulfilled") {
          setProfile({ ...emptyProfile, ...profileResult.value });
          setVerified(profileResult.value.verification_status === "verified");
          setIsFounder(profileResult.value.is_founder === true);
        } else {
          errors.push(profileResult.reason instanceof Error ? profileResult.reason.message : "Não foi possível carregar os dados do perfil.");
        }
        if (userResult.status === "fulfilled" && !userResult.value.error) {
          setEmail(userResult.value.data.user?.email ?? "");
        } else {
          errors.push("Não foi possível confirmar a sessão da conta.");
        }
        if (identityResult.status === "fulfilled") {
          // The persistent verification record is authoritative; editable profile data and JWT claims are not.
          setVerified(identityResult.value.verification_status === "verified");
          setIsFounder(identityResult.value.is_founder === true);
        } else {
          errors.push("Não foi possível carregar o estado de verificação.");
        }
        if (errors.length) setError(errors.join(" "));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const displayName = useMemo(
    () => profile.display_name?.trim() ||
      [profile.first_name, profile.last_name].filter(Boolean).join(" ").trim() ||
      email || "Utilizador ZION",
    [profile.display_name, profile.first_name, profile.last_name, email],
  );

  const initials = displayName.split(/\s+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0]?.toUpperCase()).join("");

  useEffect(() => {
    if (!avatarFile) {
      setAvatarPreview("");
      return;
    }
    const previewUrl = URL.createObjectURL(avatarFile);
    setAvatarPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [avatarFile]);

  function selectAvatar(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      setError("A fotografia deve estar em formato JPG, PNG, WebP ou GIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("A fotografia ultrapassa o limite de 5 MB.");
      return;
    }
    setError("");
    setSaved(false);
    setAvatarFile(file);
  }

  useEffect(() => {
    if (!coverFile) { setCoverPreview(""); return; }
    const previewUrl = URL.createObjectURL(coverFile);
    setCoverPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [coverFile]);

  function selectCover(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("A capa deve estar em formato JPG, PNG ou WebP.");
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("A imagem de capa ultrapassa o limite de 8 MB.");
      return;
    }
    setError("");
    setSaved(false);
    setRemoveCover(false);
    setCoverFile(file);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setSaved(false);
    setError("");
    const supabase = createClient();
    let uploadedAvatarPath: string | undefined;
    let uploadedCoverPath: string | undefined;
    let mediaErrorMessages: string[] = [];
    let profileSaved = false;

    try {
      // Save profile text first. A failed media transfer must never discard
      // the user's name, biography, country or timezone changes.
      const updatedText = await resaRequest<Profile>("/v1/identity/profile", {
        method: "PATCH",
        body: JSON.stringify({
          display_name: profile.display_name?.trim() || null,
          first_name: profile.first_name?.trim() || null,
          last_name: profile.last_name?.trim() || null,
          bio: profile.bio?.trim() || null,
          country_code: profile.country_code?.trim().toUpperCase() || null,
          locale: profile.locale,
          timezone: profile.timezone,
        }),
      });
      profileSaved = true;
      setProfile((current) => ({ ...current, ...updatedText }));

      let avatarUrlUpdate: string | undefined;
      let coverPathUpdate: string | null | undefined;

      const { data: userData, error: userError } = (avatarFile || coverFile)
        ? await supabase.auth.getUser()
        : { data: { user: null }, error: null };

      if ((avatarFile || coverFile) && (userError || !userData.user)) {
        mediaErrorMessages.push("A sessão não está disponível para enviar as imagens.");
      } else if (userData.user) {
        if (avatarFile) {
          try {
            const extension = avatarFile.type === "image/png" ? "png"
              : avatarFile.type === "image/webp" ? "webp"
              : avatarFile.type === "image/gif" ? "gif" : "jpg";
            const avatarPath = `${userData.user.id}/avatar-${crypto.randomUUID()}.${extension}`;
            const upload = await supabase.storage.from("resa-media").upload(avatarPath, avatarFile, {
              contentType: avatarFile.type,
              upsert: false,
            });
            if (upload.error) throw upload.error;
            uploadedAvatarPath = avatarPath;
            avatarUrlUpdate = supabase.storage.from("resa-media").getPublicUrl(avatarPath).data.publicUrl;
          } catch (reason) {
            mediaErrorMessages.push(`Fotografia: ${reason instanceof Error ? reason.message : "não foi possível enviar"}`);
          }
        }

        if (coverFile) {
          try {
            const extension = coverFile.type === "image/jpeg" ? "jpg" : coverFile.type === "image/png" ? "png" : "webp";
            const coverPath = `${userData.user.id}/cover-${crypto.randomUUID()}-${Date.now()}.${extension}`;
            const upload = await supabase.storage.from("resa-profile-covers").upload(coverPath, coverFile, {
              contentType: coverFile.type,
              upsert: false,
            });
            if (upload.error) throw upload.error;
            uploadedCoverPath = coverPath;
            coverPathUpdate = coverPath;
          } catch (reason) {
            mediaErrorMessages.push(`Capa: ${reason instanceof Error ? reason.message : "não foi possível enviar"}`);
          }
        }
      }

      if (removeCover && !uploadedCoverPath) coverPathUpdate = null;

      const mediaPatch: { avatar_url?: string | null; cover_path?: string | null } = {};
      if (avatarUrlUpdate) mediaPatch.avatar_url = avatarUrlUpdate;
      if (coverPathUpdate !== undefined) mediaPatch.cover_path = coverPathUpdate;

      if (Object.keys(mediaPatch).length) {
        try {
          const updatedMedia = await resaRequest<Profile>("/v1/identity/profile", {
            method: "PATCH",
            body: JSON.stringify(mediaPatch),
          });
          setProfile((current) => ({ ...current, ...updatedMedia }));
          if (avatarUrlUpdate) setAvatarFile(null);
          if (uploadedCoverPath || removeCover) {
            setCoverFile(null);
            setRemoveCover(false);
          }
          if ((uploadedCoverPath || removeCover) && profile.cover_path && profile.cover_path !== uploadedCoverPath) {
            const cleanup = await supabase.storage.from("resa-profile-covers").remove([profile.cover_path]);
            if (cleanup.error) mediaErrorMessages.push("A capa anterior não pôde ser removida automaticamente.");
          }
        } catch (reason) {
          const message = reason instanceof Error ? reason.message : "não foi possível associar as imagens ao perfil";
          mediaErrorMessages.push(`Imagens: ${message}`);
          if (uploadedAvatarPath) {
            const cleanup = await supabase.storage.from("resa-media").remove([uploadedAvatarPath]);
            if (cleanup.error) mediaErrorMessages.push("A fotografia enviada ficou pendente de limpeza.");
          }
          if (uploadedCoverPath) {
            const cleanup = await supabase.storage.from("resa-profile-covers").remove([uploadedCoverPath]);
            if (cleanup.error) mediaErrorMessages.push("A capa enviada ficou pendente de limpeza.");
          }
        }
      }

      if (profileSaved && mediaErrorMessages.length) {
        setSaved(false);
        setError(`Os dados do perfil foram guardados. ${mediaErrorMessages.join(" ")} Pode voltar a tentar enviar as imagens sem perder os dados.`);
      } else {
        setSaved(true);
        setError("");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Não foi possível guardar os dados do perfil.");
    } finally {
      setSaving(false);
    }
  }

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
    setSaved(false);
  }

  if (loading) return <main className="min-h-screen bg-[var(--zion-light)] p-6 lg:p-8"><div className="mx-auto max-w-5xl rounded-2xl border border-[var(--zion-border)] bg-white p-8 text-sm text-[var(--zion-muted)] shadow-[var(--zion-shadow-sm)]">A carregar o seu perfil…</div></main>;

  return (
    <main className="min-h-screen bg-[var(--zion-light)] p-5 lg:p-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="relative isolate overflow-hidden rounded-[30px] border border-[#203b5d] bg-[#071326] text-white shadow-[0_28px_90px_rgba(5,18,38,0.24)]">
          <div className="absolute inset-0">
            {(coverPreview || profile.cover_url) && <img src={coverPreview || profile.cover_url || ""} alt="" className="h-full w-full object-cover object-center" />}
            <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(4,13,27,0.94)_0%,rgba(5,18,37,0.72)_48%,rgba(5,18,37,0.38)_100%)]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_82%_12%,rgba(91,166,237,0.24),transparent_34%),linear-gradient(0deg,rgba(4,13,27,0.52),transparent_65%)]" />
            <div className="absolute inset-0 opacity-[0.12]" style={{ backgroundImage: "linear-gradient(135deg,transparent 0%,rgba(255,255,255,.18) 48%,transparent 49%)", backgroundSize: "54px 54px" }} />
          </div>
          <div className="relative flex min-h-[250px] flex-col justify-between gap-8 p-6 sm:min-h-[300px] sm:p-9">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-[10px] font-bold uppercase tracking-[0.28em] text-sky-200/80">ZION · Identidade digital</p><p className="mt-2 text-xs text-white/60">O teu espaço. A tua história. A tua comunidade.</p></div>
              <button type="button" onClick={() => coverInputRef.current?.click()} className="rounded-full border border-white/20 bg-black/20 px-3.5 py-2 text-[11px] font-semibold text-white/90 backdrop-blur-xl transition hover:border-sky-200/60 hover:bg-white/10">Alterar capa</button>
            </div>
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end sm:gap-5">
              <button type="button" onClick={() => avatarInputRef.current?.click()} className="group relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[28px] border border-white/30 bg-white/10 text-3xl font-semibold text-white shadow-[0_16px_42px_rgba(0,0,0,0.32)] ring-4 ring-white/10 backdrop-blur sm:h-28 sm:w-28" aria-label="Alterar fotografia de perfil" title="Alterar fotografia">
                {(avatarPreview || profile.avatar_url) ? <img src={avatarPreview || profile.avatar_url || ""} alt={`Fotografia de ${displayName}`} className="h-full w-full object-cover" /> : (initials || "Z")}
                <span className="absolute inset-x-0 bottom-0 bg-black/65 px-2 py-1.5 text-center text-[9px] font-semibold text-white opacity-0 transition group-hover:opacity-100">Alterar</span>
              </button>
              <div className="min-w-0 pb-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-sky-200/80">Perfil pessoal</p>
                <div className="mt-1 flex flex-wrap items-center gap-2.5"><h1 className="max-w-full truncate text-2xl font-semibold tracking-[-0.04em] sm:text-3xl">{displayName}</h1>{verified && <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center" role="img" aria-label="Conta verificada pelo ZION" title="Conta verificada pelo ZION"><svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6"><path d="M12 1.2 14.5 3l3.1-.1 1.1 2.9 2.9 1.1-.1 3.1 1.8 2.5-1.8 2.5.1 3.1-2.9 1.1-1.1 2.9-3.1-.1L12 23.8 9.5 22l-3.1.1-1.1-2.9-2.9-1.1.1-3.1L.7 12.5l1.8-2.5-.1-3.1 2.9-1.1 1.1-2.9 3.1.1L12 1.2Z" fill="#DCEBFA"/><path d="M12 2.7 14 4.2l2.6-.1 1 2.4 2.4 1-.1 2.6 1.5 2-1.5 2 .1 2.6-2.4 1-1 2.4-2.6-.1-2 1.5-2-1.5-2.6.1-1-2.4-2.4-1 .1-2.6-1.5-2 1.5-2-.1-2.6 2.4-1 1-2.4 2.6.1 2-1.5Z" fill="#1264D8" stroke="#56C8FF" strokeWidth=".65"/><path d="m8.1 12.2 2.5 2.5 5.4-5.5" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg></span>}{isFounder && <span className="inline-flex items-center gap-1 rounded-full border border-amber-200/30 bg-amber-300/15 px-3 py-1.5 text-xs font-semibold text-amber-100">Fundador ZION</span>}</div>
                <p className="mt-2 break-all text-xs text-white/65">{email || "Email não disponível"}</p>
              </div>
            </div>
          </div>
        </header>

        <YouthPersonalJourney />

        <form onSubmit={save} className="zion-form rounded-2xl border border-[var(--zion-border)] bg-white p-6 shadow-[var(--zion-shadow-sm)] sm:p-8">
          <div className="border-b border-[var(--zion-border)] pb-5">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--zion-dark)]">Dados do perfil</h2>
            <p className="mt-1 text-sm text-[var(--zion-muted)]">Dados reais associados à sua identidade ZION.</p>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <label className="space-y-2"><span className="text-sm font-medium text-[var(--zion-dark)]">Nome</span><input value={profile.first_name ?? ""} onChange={(e) => update("first_name", e.target.value)} className="w-full rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" autoComplete="given-name" /></label>
            <label className="space-y-2"><span className="text-sm font-medium text-[var(--zion-dark)]">Apelido</span><input value={profile.last_name ?? ""} onChange={(e) => update("last_name", e.target.value)} className="w-full rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" autoComplete="family-name" /></label>
            <label className="space-y-2 sm:col-span-2"><span className="text-sm font-medium text-[var(--zion-dark)]">Nome de apresentação</span><input value={profile.display_name ?? ""} onChange={(e) => update("display_name", e.target.value)} className="w-full rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" maxLength={120} /></label>
            <label className="space-y-2 sm:col-span-2"><span className="text-sm font-medium text-[var(--zion-dark)]">Biografia</span><textarea value={profile.bio ?? ""} onChange={(e) => update("bio", e.target.value)} rows={4} className="w-full resize-y rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" maxLength={500} /></label>
            <label className="space-y-2"><span className="text-sm font-medium text-[var(--zion-dark)]">País (código ISO)</span><input value={profile.country_code ?? ""} onChange={(e) => update("country_code", e.target.value)} placeholder="AO" maxLength={2} className="w-full rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 uppercase outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" autoComplete="country" /></label>
            <label className="space-y-2"><span className="text-sm font-medium text-[var(--zion-dark)]">Fuso horário</span><input value={profile.timezone ?? ""} onChange={(e) => update("timezone", e.target.value)} placeholder="Africa/Luanda" className="w-full rounded-xl border border-[var(--zion-border)] bg-white px-4 py-3 outline-none transition focus:border-[var(--zion-sky)] focus:ring-4 focus:ring-[var(--zion-sky)]/10" /></label>
            <div className="space-y-3 sm:col-span-2">
              <div className="overflow-hidden rounded-2xl border border-[var(--zion-border)] bg-[var(--zion-light)]">
                <div className="relative h-36 bg-[linear-gradient(115deg,#07142c,#102b55_52%,#1b4771)] sm:h-48">
                  {(coverPreview || (!removeCover && profile.cover_url)) && <img src={coverPreview || profile.cover_url || ""} alt="Pré-visualização da capa" className="h-full w-full object-cover" />}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-4 pb-3 pt-8 text-xs font-semibold text-white">Capa do perfil RESA</div>
                </div>
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-[var(--zion-dark)]">Imagem de capa</p><p className="mt-1 text-xs text-[var(--zion-muted)]">Imagem panorâmica JPG, PNG ou WebP até 8 MB.</p></div>
                  <input ref={coverInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { selectCover(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => { setRemoveCover(false); coverInputRef.current?.click(); }} className="rounded-xl border border-[var(--zion-border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--zion-dark)] transition hover:border-[var(--zion-sky)] hover:text-[var(--zion-primary)]">{coverFile ? "Escolher outra capa" : profile.cover_url ? "Alterar capa" : "Adicionar capa"}</button>
                    {profile.cover_path && <button type="button" onClick={() => { setCoverFile(null); setRemoveCover((current) => !current); setSaved(false); setError(""); }} className="rounded-xl border border-[var(--zion-border)] bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:border-red-300 hover:text-red-700">{removeCover ? "Cancelar remoção" : "Remover capa"}</button>}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-3 rounded-xl border border-[var(--zion-border)] bg-[var(--zion-light)] p-4 sm:flex-row sm:items-center">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white text-xl font-bold text-[var(--zion-primary)] ring-1 ring-[var(--zion-border)]">
                  {(avatarPreview || profile.avatar_url) ? <img src={avatarPreview || profile.avatar_url || ""} alt="" className="h-full w-full object-cover" /> : (initials || "Z")}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-[var(--zion-dark)]">Fotografia de perfil</p>
                  <p className="mt-1 text-xs text-[var(--zion-muted)]">Escolha uma fotografia real. JPG, PNG, WebP ou GIF até 5 MB.</p>
                </div>
                <input ref={avatarInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(e) => { selectAvatar(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                <button type="button" onClick={() => avatarInputRef.current?.click()} className="rounded-xl border border-[var(--zion-border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--zion-dark)] transition hover:border-[var(--zion-sky)] hover:text-[var(--zion-primary)]">{avatarFile ? "Escolher outra" : "Alterar fotografia"}</button>
              </div>
            </div>
          </div>

          {error && <div role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
          {saved && <div role="status" className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">Perfil guardado com sucesso.</div>}

          <div className="mt-8 flex flex-col gap-3 border-t border-[var(--zion-border)] pt-6 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-sm font-medium text-[var(--zion-dark)]">Conta</p><p className="text-xs text-[var(--zion-muted)]">{email || "Sem email disponível"}</p></div>
            <button disabled={saving} type="submit" className="rounded-xl bg-[var(--zion-primary)] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--zion-primary-deep)] disabled:cursor-not-allowed disabled:opacity-50">{saving ? "A guardar…" : "Guardar perfil"}</button>
          </div>
        </form>

        <VerificationCenter />
        {profile.id && <ResaSocialNetwork userId={profile.id} />}
      </div>
    </main>
  );
}
