"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ResaIcon from "./ResaIcon";
import NotificationBell from "@/components/notifications/NotificationBell";
import { resaRequest } from "@/lib/resa/api";

type ProfilePreview = {
  display_name: string | null;
  first_name: string | null;
  last_name: string | null;
  avatar_url: string | null;
  verification_status?: string | null;
  is_founder?: boolean;
};

type VerificationStatus = {
  verification_status: string;
  is_founder?: boolean;
};

const primaryNavigation = [
  ["Mural", "home", "/resa"],
  ["Explorar", "search", "/resa/explore"],
  ["Reels", "story", "/resa/reels"],
  ["Comunidades", "users", "/resa/communities"],
  ["Lives", "live", "/resa/live"],
  ["Mensagens", "message", "/resa/messages"],
] as const;

const secondaryNavigation = [
  ["Stories", "story", "/resa/stories"],
  ["Reuniões", "users", "/resa/meetings"],
  ["Eventos", "calendar", "/resa/events"],
  ["Guardados", "bookmark", "/resa/saved"],
  ["Oração", "prayer", "/resa/prayer"],
  ["Creator Studio", "creator", "/resa/creator"],
] as const;

const mobileMoreNavigation = [
  ...secondaryNavigation,
  ["Lives", "live", "/resa/live"],
] as const;

function profileName(profile: ProfilePreview | null) {
  return profile?.display_name?.trim() ||
    [profile?.first_name, profile?.last_name].filter(Boolean).join(" ").trim() ||
    "Perfil";
}

function VerifiedBadge({ size = 22 }: { size?: number }) {
  return (
    <span role="img" aria-label="Conta verificada" title="Conta verificada" className="inline-flex shrink-0 items-center justify-center align-middle drop-shadow-sm" style={{ width: size, height: size }}>
      <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true"><path d="M12 1.2 14.5 3l3.1-.1 1.1 2.9 2.9 1.1-.1 3.1 1.8 2.5-1.8 2.5.1 3.1-2.9 1.1-1.1 2.9-3.1-.1L12 23.8 9.5 22l-3.1.1-1.1-2.9-2.9-1.1.1-3.1L.7 12.5l1.8-2.5-.1-3.1 2.9-1.1 1.1-2.9 3.1.1L12 1.2Z" fill="#DCEBFA"/><path d="M12 2.7 14 4.2l2.6-.1 1 2.4 2.4 1-.1 2.6 1.5 2-1.5 2 .1 2.6-2.4 1-1 2.4-2.6-.1-2 1.5-2-1.5-2.6.1-1-2.4-2.4-1 .1-2.6-1.5-2 1.5-2-.1-2.6 2.4-1 1-2.4 2.6.1 2-1.5Z" fill="#1264D8" stroke="#56C8FF" strokeWidth=".65"/><path d="m8.1 12.2 2.5 2.5 5.4-5.5" fill="none" stroke="#fff" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/></svg>
    </span>
  );
}

function Avatar({ profile, verified = false, size = "h-9 w-9" }: { profile: ProfilePreview | null; verified?: boolean; size?: string }) {
  return (
    <span className={`relative inline-flex ${size} shrink-0 items-center justify-center overflow-visible rounded-full`}>
      <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#252d3a] to-[#11151d] text-xs font-extrabold text-[var(--zion-text)] ring-2 ring-[#11151D]">
        {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-full w-full object-cover" /> : profileName(profile).slice(0, 1).toUpperCase()}
      </span>
      {verified && <span className="absolute -bottom-1 -right-1 z-10 rounded-full bg-white p-[1px]"><VerifiedBadge size={19} /></span>}
    </span>
  );
}

export default function ResaNavigation() {
  const pathname = usePathname();
  const [profile, setProfile] = useState<ProfilePreview | null>(null);
  const [verification, setVerification] = useState<VerificationStatus | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const desktopMoreRef = useRef<HTMLDivElement>(null);
  const mobileMoreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const desktopMoreButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMoreButtonRef = useRef<HTMLButtonElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    Promise.allSettled([
      resaRequest<ProfilePreview>("/v1/identity/profile"),
      resaRequest<VerificationStatus>("/v1/identity/verification"),
    ]).then(([profileResult, verificationResult]) => {
      if (!active) return;
      const nextProfile = profileResult.status === "fulfilled" ? profileResult.value : null;
      setProfile(nextProfile);
      setVerification(
        verificationResult.status === "fulfilled"
          ? verificationResult.value
          : nextProfile?.verification_status
            ? { verification_status: nextProfile.verification_status, is_founder: nextProfile.is_founder }
            : null,
      );
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    function closeMenus(event: PointerEvent) {
      const target = event.target as Node;
      if (!desktopMoreRef.current?.contains(target) && !mobileMoreRef.current?.contains(target)) setMoreOpen(false);
      if (!accountRef.current?.contains(target)) setAccountOpen(false);
    }
    function handleMenuKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      if (accountOpen) {
        setAccountOpen(false);
        accountButtonRef.current?.focus();
      } else if (moreOpen) {
        setMoreOpen(false);
        (desktopMoreButtonRef.current ?? mobileMoreButtonRef.current)?.focus();
      }
    }
    document.addEventListener("pointerdown", closeMenus);
    document.addEventListener("keydown", handleMenuKeyDown);
    return () => {
      document.removeEventListener("pointerdown", closeMenus);
      document.removeEventListener("keydown", handleMenuKeyDown);
    };
  }, [accountOpen, moreOpen]);

  const isActive = (href: string) => pathname === href || (href !== "/resa" && pathname.startsWith(href));
  const activeMore = mobileMoreNavigation.some(([, , href]) => isActive(href));
  const isVerified = verification?.verification_status === "verified";

  return (
    <>
      <header className="zion-resa-chrome sticky top-0 z-[60] border-b border-white/10 bg-[#090B10]/90 px-3 py-2.5 backdrop-blur-2xl sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 lg:ml-[88px]">
          <Link href="/resa" className="flex shrink-0 items-center gap-2.5 rounded-xl px-1 py-1" aria-label="RESA — Mural">
            <span className="zion-resa-brand text-[15px] font-semibold tracking-[0.22em] text-[var(--zion-text)]">RESA</span>
            <span className="hidden rounded-full border border-[rgba(214,182,107,.24)] bg-[rgba(214,182,107,.08)] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#D6B66B] sm:inline-flex">Comunidade</span>
          </Link>

          <div className="ml-auto flex items-center gap-1.5">
            <Link href="/resa/explore" aria-label="Pesquisar no RESA" title="Pesquisar" className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-white/[0.08] hover:text-[#F0D99A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
              <ResaIcon name="search" size={18} />
            </Link>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl hover:bg-white/[0.06]"><NotificationBell /></div>
            <div ref={accountRef} className="relative">
              <button ref={accountButtonRef} type="button" onClick={() => { setAccountOpen((v) => !v); setMoreOpen(false); }} aria-expanded={accountOpen} aria-controls="resa-account-menu" aria-haspopup="menu" aria-label="Abrir menu da conta" className="flex items-center gap-2 rounded-xl border border-transparent p-1 transition hover:border-white/10 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500">
                <Avatar profile={profile} verified={isVerified} />
                <span className="hidden max-w-[130px] truncate pr-1 text-xs font-semibold text-slate-200 sm:block">{profileName(profile)}</span>
                <span className="hidden pr-1 text-[10px] text-slate-400 sm:block">⌄</span>
              </button>
              {accountOpen && (
                <div id="resa-account-menu" role="menu" className="absolute right-0 top-[calc(100%+10px)] z-[80] w-64 overflow-hidden rounded-[20px] border border-white/10 bg-[#11151D] p-1.5 shadow-[0_24px_70px_rgba(15,23,42,0.18)]">
                  <div className="flex items-center gap-3 rounded-2xl bg-[#0b1c39] p-3 text-white">
                    <Avatar profile={profile} verified={isVerified} size="h-10 w-10" />
                    <div className="min-w-0"><p className="truncate text-sm font-bold">{profileName(profile)}</p><p className="mt-0.5 text-[11px] text-slate-300">Identidade ZION</p></div>
                  </div>
                  <Link role="menuitem" href="/profile" onClick={() => setAccountOpen(false)} className="mt-1 flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-200 hover:bg-white/[0.06]"><ResaIcon name="user" size={16} />Perfil</Link>
                  <Link role="menuitem" href="/account" onClick={() => setAccountOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-slate-200 hover:bg-white/[0.06]"><ResaIcon name="settings" size={16} />Conta e segurança</Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <aside className="fixed bottom-4 left-4 top-[82px] z-50 hidden w-[76px] flex-col items-center rounded-[26px] border border-white/80 bg-[#11151D]/90 py-3 shadow-[0_18px_55px_rgba(15,35,65,0.10)] backdrop-blur-2xl lg:flex" aria-label="Navegação principal RESA">
        <nav className="flex w-full flex-1 flex-col items-center gap-1.5">
          {primaryNavigation.map(([name, icon, href]) => {
            const active = isActive(href);
            return (
              <Link key={href} href={href} aria-label={name} aria-current={active ? "page" : undefined} title={name} className={`group flex w-[62px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${active ? "bg-[#091735] text-white shadow-[0_8px_22px_rgba(9,23,53,0.18)]" : "text-slate-400 hover:bg-white/[0.08] hover:text-[#F0D99A]"}`}>
                <ResaIcon name={icon} size={19} />
                <span className="text-[9px] font-semibold leading-none">{name}</span>
              </Link>
            );
          })}
        </nav>
        <div ref={desktopMoreRef} className="relative mt-2 w-full px-2">
          <button ref={desktopMoreButtonRef} type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} aria-controls="resa-desktop-more-menu" aria-haspopup="menu" aria-label="Mais áreas do RESA" title="Mais áreas" className={`flex w-full flex-col items-center gap-1 rounded-2xl py-3 text-slate-400 transition hover:bg-white/[0.08] hover:text-[#F0D99A] ${activeMore || moreOpen ? "bg-white/[0.08] text-[#F0D99A]" : ""}`}>
            <ResaIcon name="more" size={19} /><span className="text-[9px] font-semibold">Mais</span>
          </button>
          {moreOpen && <div id="resa-desktop-more-menu" role="menu" className="absolute bottom-0 left-[calc(100%+12px)] w-56 rounded-2xl border border-white/10 bg-[#11151D] p-1.5 shadow-[0_22px_60px_rgba(15,23,42,0.16)]">
            {secondaryNavigation.map(([name, icon, href]) => <Link key={href} role="menuitem" href={href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${isActive(href) ? "bg-white/[0.08] text-[#F0D99A]" : "text-slate-300 hover:bg-white/[0.06]"}`}><ResaIcon name={icon} size={16} />{name}</Link>)}
          </div>}
        </div>
      </aside>

      <nav className="fixed inset-x-0 bottom-0 z-[70] border-t border-white/10 bg-[#090B10]/95 px-1 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 shadow-[0_-12px_35px_rgba(15,35,65,0.08)] backdrop-blur-2xl lg:hidden" aria-label="Navegação móvel RESA">
        <div className="mx-auto flex max-w-xl items-stretch justify-around gap-1">
          {primaryNavigation.filter(([, , href]) => ["/resa", "/resa/explore", "/resa/reels", "/resa/communities", "/resa/messages"].includes(href)).map(([name, icon, href]) => {
            const active = isActive(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold transition ${active ? "text-[#F0D99A]" : "text-slate-400 hover:text-slate-200"}`}>
              <span className={`flex h-8 w-10 items-center justify-center rounded-xl ${active ? "bg-[rgba(214,182,107,.12)]" : ""}`}><ResaIcon name={icon} size={19} /></span><span className="truncate">{name}</span>
            </Link>;
          })}
          <div className="relative flex min-w-0 flex-1 items-center justify-center" ref={mobileMoreRef}>
            <button ref={mobileMoreButtonRef} type="button" onClick={() => setMoreOpen((v) => !v)} aria-expanded={moreOpen} aria-controls="resa-mobile-more-menu" aria-haspopup="menu" className={`flex w-full flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-semibold ${activeMore || moreOpen ? "text-[#F0D99A]" : "text-slate-400"}`}>
              <span className={`flex h-8 w-10 items-center justify-center rounded-xl ${activeMore || moreOpen ? "bg-[rgba(214,182,107,.12)]" : ""}`}><ResaIcon name="more" size={19} /></span><span>Mais</span>
            </button>
            {moreOpen && <div id="resa-mobile-more-menu" role="menu" className="absolute bottom-[calc(100%+12px)] right-0 w-60 rounded-2xl border border-white/10 bg-[#11151D] p-1.5 shadow-[0_22px_60px_rgba(15,23,42,0.18)]">
              {mobileMoreNavigation.map(([name, icon, href]) => <Link key={href} role="menuitem" href={href} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${isActive(href) ? "bg-white/[0.08] text-[#F0D99A]" : "text-slate-300 hover:bg-white/[0.06]"}`}><ResaIcon name={icon} size={16} />{name}</Link>)}
            </div>}
          </div>
        </div>
      </nav>
    </>
  );
}
