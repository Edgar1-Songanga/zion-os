"use client";
import { createClient } from "@/lib/supabase/client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export const ZION_THEMES = [
{id:"obsidian",name:"Signature Obsidian",description:"Escuro, profundo e dourado.",canvas:"#090B10",surface:"#141923",raised:"#1B2230",text:"#F2F0EA",muted:"#A5ADBA",accent:"#D6B66B",accentText:"#17130A",border:"rgba(214,182,107,.22)",scheme:"dark"},
{id:"atlantic",name:"Signature Atlantic Blue",description:"Azul institucional e luminoso.",canvas:"#F3F6FA",surface:"#FFFFFF",raised:"#E8EEF6",text:"#172B46",muted:"#61748D",accent:"#246BB5",accentText:"#FFFFFF",border:"rgba(40,120,208,.20)",scheme:"light"},
{id:"ivory",name:"Signature Ivory",description:"Marfim quente e elegância discreta.",canvas:"#F5F2EA",surface:"#FFFEFA",raised:"#EEE9DE",text:"#24272D",muted:"#77766F",accent:"#B99A5B",accentText:"#17130A",border:"rgba(125,105,68,.20)",scheme:"light"},
{id:"emerald",name:"Signature Emerald",description:"Verde profundo e equilíbrio natural.",canvas:"#EEF3EF",surface:"#FFFFFF",raised:"#E2EBE4",text:"#18382F",muted:"#647A70",accent:"#216F59",accentText:"#FFFFFF",border:"rgba(39,134,107,.20)",scheme:"light"},
{id:"burgundy",name:"Signature Burgundy",description:"Bordô, carácter e sofisticação.",canvas:"#F5EFF1",surface:"#FFFCFD",raised:"#EEE2E6",text:"#401D2B",muted:"#806B73",accent:"#A85A70",accentText:"#FFFFFF",border:"rgba(168,90,112,.20)",scheme:"light"},
{id:"amethyst",name:"Signature Amethyst",description:"Violeta contemporâneo e serenidade.",canvas:"#F3F0F8",surface:"#FFFFFF",raised:"#EAE4F2",text:"#30234E",muted:"#766C8B",accent:"#8065B3",accentText:"#FFFFFF",border:"rgba(128,101,179,.20)",scheme:"light"},
{id:"ocean",name:"Signature Ocean",description:"Azul oceânico e turquesa.",canvas:"#EDF5F5",surface:"#FFFFFF",raised:"#E0EEEE",text:"#103A46",muted:"#587478",accent:"#1C747D",accentText:"#FFFFFF",border:"rgba(35,142,152,.20)",scheme:"light"},
{id:"platinum",name:"Signature Platinum",description:"Grafite, prata e precisão.",canvas:"#ECEFF2",surface:"#FFFFFF",raised:"#E1E5EA",text:"#202832",muted:"#687583",accent:"#5C6F83",accentText:"#FFFFFF",border:"rgba(105,125,146,.22)",scheme:"light"},
{id:"sand",name:"Signature Sand",description:"Areia mineral e terracota.",canvas:"#F0E8DB",surface:"#FFFDF8",raised:"#E8DDCD",text:"#49372D",muted:"#79695C",accent:"#9D593E",accentText:"#FFFFFF",border:"rgba(182,109,78,.22)",scheme:"light"},
{id:"midnight",name:"Signature Midnight",description:"Azul-noite e aço.",canvas:"#0B1930",surface:"#12233D",raised:"#1A2E4B",text:"#F0F4FA",muted:"#A4B5CC",accent:"#789BC5",accentText:"#101B2B",border:"rgba(120,155,197,.25)",scheme:"dark"},
{id:"rose",name:"Signature Rose",description:"Rosa mineral e champanhe.",canvas:"#F4E9E9",surface:"#FFFAFA",raised:"#EEDDDD",text:"#30262A",muted:"#806F74",accent:"#925C67",accentText:"#FFFFFF",border:"rgba(185,121,133,.22)",scheme:"light"},
{id:"forest",name:"Signature Forest",description:"Verde-floresta e ouro suave.",canvas:"#10271F",surface:"#18352A",raised:"#214333",text:"#F0F3EA",muted:"#B1C1B3",accent:"#D9C18A",accentText:"#1B2118",border:"rgba(217,193,138,.24)",scheme:"dark"}
] as const;

export type ZionThemeId = (typeof ZION_THEMES)[number]["id"];
type Value = { theme: ZionThemeId; setTheme: (value: ZionThemeId) => Promise<void>; themes: typeof ZION_THEMES; saving: boolean; saveError: string | null };
const Context = createContext<Value | null>(null);
const KEY = "zion.theme";
const accountKey = (userId: string) => `${KEY}:${userId}`;
const valid = (value: unknown): value is ZionThemeId => typeof value === "string" && ZION_THEMES.some((item) => item.id === value);
const readTheme = (key: string, fallback: ZionThemeId = "obsidian"): ZionThemeId => {
  try { const value = window.localStorage.getItem(key); return valid(value) ? value : fallback; }
  catch { return fallback; }
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ZionThemeId>("obsidian");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const authRevision = useRef(0);

  const applyTheme = useCallback((value: ZionThemeId, storageKey?: string) => {
    setThemeState(value);
    document.documentElement.dataset.zionTheme = value;
    document.documentElement.style.colorScheme = ZION_THEMES.find((item) => item.id === value)?.scheme ?? "dark";
    if (storageKey) { try { window.localStorage.setItem(storageKey, value); } catch { /* Storage may be unavailable; the active theme still applies. */ } }
  }, []);

  useEffect(() => {
    let active = true;
    const supabase = createClient();
    const initialRevision = authRevision.current;

    const restore = async () => {
      try {
        const { data, error } = await supabase.auth.getUser();
        if (error) throw error;
        if (!active || authRevision.current !== initialRevision) return;
        const user = data.user;
        const preferred = user?.user_metadata?.preferred_theme;
        const storageKey = user ? accountKey(user.id) : KEY;
        const next = valid(preferred) ? preferred : readTheme(storageKey);
        applyTheme(next, storageKey);
      } catch (error) {
        if (active && authRevision.current === initialRevision) {
          console.error("[ZION theme] Preference restore failed.", error);
          applyTheme(readTheme(KEY));
        }
      }
    };

    void restore();
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!["SIGNED_IN", "SIGNED_OUT", "USER_UPDATED", "TOKEN_REFRESHED"].includes(event)) return;
      authRevision.current += 1;
      const user = session?.user;
      const storageKey = user ? accountKey(user.id) : KEY;
      const preferred = user?.user_metadata?.preferred_theme;
      const next = valid(preferred) ? preferred : readTheme(storageKey);
      applyTheme(next, storageKey);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [applyTheme]);

  const setTheme = useCallback(async (next: ZionThemeId) => {
    if (!valid(next)) return;
    authRevision.current += 1;
    setSaveError(null);
    applyTheme(next);
    setSaving(true);
    try {
      const supabase = createClient();
      const { data, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      const key = data.user ? accountKey(data.user.id) : KEY;
      try { window.localStorage.setItem(key, next); } catch { /* Account metadata remains the durable preference. */ }
      if (data.user) {
        const { error } = await supabase.auth.updateUser({ data: { preferred_theme: next } });
        if (error) throw error;
      }
    } catch (error) {
      console.error("[ZION theme] Account preference save failed.", error);
      setSaveError("O tema foi aplicado neste dispositivo, mas não foi possível guardá-lo na conta.");
    } finally {
      setSaving(false);
    }
  }, [applyTheme]);

  const value = useMemo(() => ({ theme, setTheme, themes: ZION_THEMES, saving, saveError }), [theme, setTheme, saving, saveError]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useZionTheme() {
  const value = useContext(Context);
  if (!value) throw new Error("useZionTheme must be used inside ThemeProvider");
  return value;
}
