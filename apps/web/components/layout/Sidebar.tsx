"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslation } from "@/components/i18n";
import { createClient } from "@/lib/supabase/client";
import { resaRequest } from "@/lib/resa/api";

type NavItem = { name: string; path: string };
type NavSection = { title: string; items: NavItem[] };

function NavIcon({ index }: { index: number }) {
  const paths = [
    "M3 10.5 12 3l9 7.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-8Z",
    "M4 5h16v14H4z M8 9h8 M8 13h5",
    "M12 3v18M3 12h18",
    "M5 20a7 7 0 0 1 14 0M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
    "M4 5h16v15H4z M8 2v6M16 2v6M4 10h16",
    "M12 21s-7-4.35-7-10V5l7-3 7 3v6c0 5.65-7 10-7 10Z",
    "M4 18h16M6 18V9M10 18V5M14 18v-7M18 18V7",
    "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  ];
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={paths[index % paths.length]} /></svg>;
}

function uniqueSections(sections: NavSection[]): NavSection[] {
  const seen = new Set<string>();
  return sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => {
      if (seen.has(item.path)) return false;
      seen.add(item.path);
      return true;
    }),
  })).filter((section) => section.items.length > 0);
}

export default function Sidebar({ collapsed = false, mobileOpen = false, onClose }: { collapsed?: boolean; mobileOpen?: boolean; onClose?: () => void }) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const asideRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mobileOpen || isDesktop) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose?.();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = asideRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [mobileOpen, isDesktop, onClose]);
  const [globalAdmin, setGlobalAdmin] = useState(false);
  const [roleKeys, setRoleKeys] = useState<string[]>([]);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const loadAccess = async (user: { id: string; app_metadata?: Record<string, unknown> } | null) => {
      setGlobalAdmin(user?.app_metadata?.zion_global_role === "global_admin" && user?.app_metadata?.zion_verified === true);
      if (!user) { setRoleKeys([]); return; }
      try {
        const context = await resaRequest<{ memberships?: Array<{ role?: { key?: string } | null }> }>("/v1/identity/profile/access");
        const keys = (context.memberships ?? []).map((membership) => membership.role?.key ?? "").filter(Boolean);
        if (keys.length > 0) { if (active) setRoleKeys(keys); return; }
      } catch { /* Use the user's own RLS-scoped membership records as fallback. */ }
      try {
        const { data: memberships, error } = await supabase.from("organization_memberships").select("role_id").eq("user_id", user.id).eq("status", "ACTIVE");
        if (error) throw error;
        const ids = [...new Set((memberships ?? []).map((membership) => membership.role_id).filter(Boolean))];
        if (!ids.length) { if (active) setRoleKeys([]); return; }
        const { data: roles, error: rolesError } = await supabase.from("roles").select("key").in("id", ids);
        if (rolesError) throw rolesError;
        if (active) setRoleKeys((roles ?? []).map((role) => role.key).filter(Boolean));
      } catch { if (active) setRoleKeys([]); }
    };
    void supabase.auth.getUser().then(({ data }) => { if (active) void loadAccess(data.user ?? null); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void loadAccess(session?.user ?? null), 0);
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError(false);
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (error) {
        console.error("[ZION auth] Sign out failed.", error);
        setSigningOut(false);
        setSignOutError(true);
        return;
      }
      window.location.replace("/auth/sign-in?force=1");
    } catch (error) {
      console.error("[ZION auth] Sign out request failed.", error);
      setSigningOut(false);
      setSignOutError(true);
    }
  }

  const hasRole = (...keys: string[]) => globalAdmin || roleKeys.some((key) => keys.includes(key));
  const isOrganizationManager = hasRole("organization_owner", "organization_admin", "organization_leader");
  const isMinistryManager = hasRole("organization_owner", "organization_admin", "organization_leader", "pastor", "ministry_leader", "department_leader", "sabbath_school_director");
  const isStewardshipManager = !globalAdmin && hasRole("stewardship_manager");
  const isYouthDirector = hasRole("youth_director");

  const sections = uniqueSections([
    { title: t("navPrimary"), items: [{ name: t("dashboard"), path: "/dashboard" }, { name: t("navResaCommunity"), path: "/resa" }] },
    { title: t("navSpiritualLife"), items: [
      { name: t("bibleEngine"), path: "/bible-engine" }, { name: t("sabbathSchool"), path: "/sabbath-school" },
      { name: t("devotion"), path: "/devotion" }, { name: t("spiritualGrowth"), path: "/spiritual-growth" },
      { name: t("spiritualVision"), path: "/spiritual-experience" }, { name: t("adventistSources"), path: "/adventist-canon" },
      { name: t("spiritualChat"), path: "/spiritual-chat" },
    ] },
    { title: t("navMinistriesParticipation"), items: [
      ...(isMinistryManager || isYouthDirector ? [{ name: t("navYouthMinistry"), path: "/youth" }] : []),
      ...(isStewardshipManager ? [{ name: t("navChristianStewardship"), path: "/stewardship" }] : []),
    ] },
    { title: t("navAdministrationSection"), items: [
      ...(globalAdmin ? [{ name: t("navGlobalAdministration"), path: "/admin" }, { name: t("navPlatformUsers"), path: "/admin/users" }, { name: t("navAccountVerification"), path: "/admin/verification" }] : []),
      ...(isOrganizationManager ? [{ name: t("navChurchAdministration"), path: "/church-administration" }] : []),
      ...(isMinistryManager ? [{ name: t("navMinistriesDepartments"), path: "/ministry" }] : []),
      ...(isStewardshipManager ? [{ name: t("navChristianStewardship"), path: "/stewardship" }] : []),
      ...(hasRole("secretary", "organization_owner", "organization_admin") ? [{ name: t("navSecretariat"), path: "/secretariat" }] : []),
      ...(hasRole("finance_manager", "organization_owner", "organization_admin") ? [{ name: t("navFinance"), path: "/finance" }] : []),
      ...(hasRole("hr_manager", "organization_owner", "organization_admin") ? [{ name: t("navHumanResources"), path: "/hr" }] : []),
      ...(hasRole("payroll_manager", "organization_owner", "organization_admin") ? [{ name: t("navPayroll"), path: "/payroll" }] : []),
      ...(hasRole("organization_owner", "organization_admin") ? [{ name: t("navReports"), path: "/reports" }] : []),
    ] },
  ]);

  const nested = new Set(["/settings", "/admin", "/church-administration", "/secretariat", "/finance", "/hr", "/payroll", "/reports", "/ministry", "/youth", "/stewardship", "/resa", "/sabbath-school"]);
  return (
    <>
      {mobileOpen && !isDesktop && <button type="button" aria-label="Fechar navegação" onClick={onClose} className="fixed inset-0 z-40 bg-slate-950/55 backdrop-blur-[2px] md:hidden" />}
      <aside ref={asideRef} id="primary-navigation" role={mobileOpen && !isDesktop ? "dialog" : undefined} aria-modal={mobileOpen && !isDesktop ? true : undefined} aria-label="Navegação principal" aria-hidden={!isDesktop && !mobileOpen} inert={!isDesktop && !mobileOpen} className={["fixed inset-y-0 left-0 z-50 flex h-dvh w-[min(18rem,86vw)] shrink-0 flex-col overflow-hidden border-r border-white/10 bg-[linear-gradient(180deg,#11151D_0%,#090B10_100%)] px-3.5 py-5 text-[var(--zion-text)] shadow-[8px_0_30px_rgba(0,0,0,0.32)] transition-transform duration-200 md:sticky md:top-0 md:z-auto md:translate-x-0 md:self-start md:h-dvh md:max-h-dvh", mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0", collapsed ? "md:w-[76px] md:px-2" : "md:w-[252px] md:px-3.5"].join(" ")}>
        <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Fechar navegação" className="absolute right-3 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-slate-200 transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#E0B85A] md:hidden">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        <Link href="/dashboard" onClick={onClose} className={["shrink-0 px-1", collapsed ? "md:px-0 md:text-center" : "md:px-3"].join(" ")} aria-label="ZION OS — Painel principal">
          <h1 className="text-[19px] font-semibold tracking-[0.16em] text-white md:text-[25px] md:tracking-[0.24em]">{collapsed ? <><span className="hidden md:inline text-[#D6B66B]">Z</span><span className="md:hidden">ZION<span className="text-[#C8A24A]">OS</span></span></> : <>ZION<span className="text-[#C8A24A]">OS</span></>}</h1>
          {!collapsed && <p className="mt-1 text-[8px] uppercase tracking-[0.1em] text-slate-300 md:text-[10px] md:tracking-[0.16em]">{t("globalDigitalEcosystem")}</p>}
        </Link>

        <nav id="primary-navigation-list" className="mt-5 min-h-0 overflow-y-auto overscroll-contain pr-1 md:mt-7 [scrollbar-color:rgba(203,213,225,0.35)_transparent] [scrollbar-width:thin]" aria-label="Navegação principal">
          {sections.map((section, sectionIndex) => (
            <section key={section.title} className="mb-4 last:mb-0 md:mb-5">
              <h2 className={["mb-2 px-2 text-[8px] md:px-3 md:text-[9px] font-semibold uppercase tracking-[0.18em] text-slate-400", collapsed ? "md:hidden" : ""].join(" ")}>{section.title}</h2>
              <div className="space-y-1">
                {section.items.map((item, itemIndex) => {
                  const active = pathname === item.path || (nested.has(item.path) && pathname.startsWith(item.path + "/"));
                  return <Link key={item.path} href={item.path} onClick={onClose} aria-label={item.name} title={collapsed ? item.name : undefined} aria-current={active ? "page" : undefined} className={["group flex min-h-10 items-center gap-2 rounded-lg px-2 py-2 text-[11px] transition-colors md:min-h-10 md:rounded-xl md:py-2.5 md:text-[13px]", collapsed ? "md:justify-center md:px-0" : "md:gap-3 md:px-3", active ? "border border-[rgba(214,182,107,.22)] bg-[rgba(214,182,107,.10)] font-semibold text-[#F0D99A] shadow-[0_8px_24px_rgba(0,0,0,0.22)]" : "text-slate-200 hover:bg-white/[0.08] hover:text-white"].join(" ")}>
                    <span className={active ? "text-[#C8A24A]" : "text-slate-400 group-hover:text-[#F0D99A]"}><NavIcon index={sectionIndex * 4 + itemIndex} /></span>
                    <span className={["truncate", collapsed ? "md:hidden" : ""].join(" ")}>{item.name}</span>
                  </Link>;
                })}
              </div>
            </section>
          ))}
        </nav>

        <div className="mt-2 shrink-0 border-t border-white/10 px-1 pt-2 md:mt-4 md:px-2 md:pt-3">\n          <Link href="/settings/appearance" onClick={onClose} aria-current={pathname === "/settings/appearance" ? "page" : undefined} title={collapsed ? "Aparência e temas" : undefined} className={["mb-2 flex min-h-10 items-center gap-2 rounded-lg px-2 py-2 text-[11px] font-semibold transition md:min-h-11 md:rounded-xl md:px-3 md:text-[13px]", collapsed ? "md:justify-center md:px-0" : "md:gap-3", pathname === "/settings/appearance" ? "bg-[var(--zion-accent)]/15 text-[var(--zion-accent)]" : "text-slate-200 hover:bg-white/[0.08]"].join(" ")}>\n            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.7 2.94-.08-.02a1.7 1.7 0 0 0-1.78.34l-.06.06h-3.4l-.06-.08a1.7 1.7 0 0 0-1.78-.34l-.08.02-1.7-2.94.06-.06A1.7 1.7 0 0 0 7.6 15l-.08-.04v-3.4l.08-.06a1.7 1.7 0 0 0 .34-1.78l-.06-.08 1.7-2.94.08.02a1.7 1.7 0 0 0 1.78-.34l.06-.06h3.4l.06.08a1.7 1.7 0 0 0 1.78.34l.08-.02 1.7 2.94-.06.06A1.7 1.7 0 0 0 19.4 11.5l.08.04v3.4z"/></svg>\n            <span className={collapsed ? "md:hidden" : ""}>Aparência e temas</span>\n          </Link>
          {!collapsed && <p className="px-1 pb-2 text-[9px] leading-3 text-slate-300 md:px-2 md:text-[10px] md:leading-4">{t("navPermissionsHint")}</p>}
          <button type="button" onClick={() => void signOut()} disabled={signingOut} className={["flex min-h-10 w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-[11px] font-semibold md:min-h-11 md:rounded-xl md:py-2.5 md:text-[13px] text-red-200 transition hover:bg-red-500/15 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0B85A] disabled:cursor-wait disabled:opacity-60", collapsed ? "md:justify-center md:px-0" : "md:gap-3 md:px-3"].join(" ")} title={t("navSignOut")}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10 17l5-5-5-5M15 12H3M21 4v16" /></svg>
            <span className={collapsed ? "md:hidden" : ""}>{t(signingOut ? "navSignOutLoading" : "navSignOut")}</span>
          </button>
          {signOutError && <p role="alert" className="px-3 pt-2 text-[11px] text-red-200">{t("navSignOutError")}</p>}
        </div>
      </aside>


    </>
  );
}
