"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { resaRequest } from "@/lib/resa/api";
import { playNotificationAlert, type NotificationAlertPreferences } from "@/lib/notifications/notification-alerts";
import { useTranslation } from "@/components/i18n";

type NotificationItem = {
  id: string;
  title: string;
  body: string;
  type: string;
  created_at: string;
  read_at?: string | null;
  data?: Record<string, unknown> | null;
};

export default function NotificationBell() {
  const { t } = useTranslation();
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushMessage, setPushMessage] = useState("");
  const [loadError, setLoadError] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [soundStyle, setSoundStyle] = useState<NonNullable<NotificationAlertPreferences["sound_style"]>>("soft");
  const [soundSaving, setSoundSaving] = useState(false);
  const soundStyleRef = useRef<NonNullable<NotificationAlertPreferences["sound_style"]>>("soft");
  const alertPreferencesRef = useRef<NotificationAlertPreferences>({ sound_style: "soft" });
  const loadingRef = useRef(false);
  const mountedRef = useRef(true);
  const pushPublicKey = process.env.NEXT_PUBLIC_RESA_VAPID_PUBLIC_KEY || "BEmbs-5tKPOjip3OfVkjD4VynTnbOTxGQkXohOT_3KTCF-vCRJzbpLrJubl1y6CowFavkTDf1gSIJdXqNK2CJP8";

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    void navigator.serviceWorker.getRegistration("/sw.js")
      .then((registration) => registration?.pushManager.getSubscription())
      .then((subscription) => setPushEnabled(Boolean(subscription)))
      .catch(() => setPushEnabled(false));
  }, []);

  function decodeVapidPublicKey(value: string): Uint8Array {
    const padding = "=".repeat((4 - value.length % 4) % 4);
    const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = window.atob(base64);
    return Uint8Array.from(raw, (character) => character.charCodeAt(0));
  }

  async function togglePush() {
    if (pushBusy) return;
    setPushBusy(true);
    setPushMessage("");
    try {
      if (!pushPublicKey) {
        setPushMessage("A configuração segura de Web Push ainda não foi concluída.");
        return;
      }
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        setPushMessage("Este navegador não suporta notificações push. Em alguns telemóveis, instale o RESA como aplicação.");
        return;
      }
      const supabase = createClient();
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) throw new Error("Inicie sessão para configurar as notificações.");

      const registration = await navigator.serviceWorker.register("/sw.js");
      if (pushEnabled) {
        const subscription = await registration.pushManager.getSubscription();
        if (subscription) {
          const endpoint = subscription.endpoint;
          await subscription.unsubscribe();
          const { error } = await supabase.from("resa_push_subscriptions")
            .delete().eq("user_id", authData.user.id).eq("endpoint", endpoint);
          if (error) throw error;
        }
        setPushEnabled(false);
        const preferences = await resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences");
        const channels = (preferences.channels ?? ["in_app"]).filter((channel) => channel !== "push");
        const updated = await resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences", {
          method: "PATCH",
          body: JSON.stringify({ channels }),
        });
        alertPreferencesRef.current = { ...alertPreferencesRef.current, ...updated, channels };
        setPushMessage("Notificações push desativadas neste dispositivo.");
        return;
      }

      let permission = Notification.permission;
      if (permission === "default") permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushMessage("Permita notificações nas definições do navegador para continuar.");
        return;
      }
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeVapidPublicKey(pushPublicKey) as BufferSource,
      });
      const serialized = subscription.toJSON();
      const p256dh = serialized.keys?.p256dh;
      const auth = serialized.keys?.auth;
      if (!p256dh || !auth) {
        await subscription.unsubscribe();
        throw new Error("O navegador não devolveu as chaves necessárias para o push.");
      }
      const { error } = await supabase.from("resa_push_subscriptions").upsert({
        user_id: authData.user.id,
        endpoint: subscription.endpoint,
        p256dh,
        auth_secret: auth,
        expiration_time: subscription.expirationTime,
        user_agent: navigator.userAgent.slice(0, 500),
        updated_at: new Date().toISOString(),
      }, { onConflict: "endpoint" });
      if (error) {
        await subscription.unsubscribe();
        throw error;
      }
      const preferences = await resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences");
      const channels = [...new Set([...(preferences.channels ?? ["in_app"]), "push"])];
      const updated = await resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences", {
        method: "PATCH",
        body: JSON.stringify({ channels }),
      });
      alertPreferencesRef.current = { ...alertPreferencesRef.current, ...updated, channels };
      setPushEnabled(true);
      setPushMessage("Notificações push ativadas neste dispositivo.");
    } catch (error) {
      setPushMessage(error instanceof Error ? error.message : "Não foi possível configurar as notificações push.");
    } finally {
      setPushBusy(false);
    }
  }

  const load = useCallback(async () => {
    if (loadingRef.current || document.visibilityState === "hidden") return;
    loadingRef.current = true;
    try {
      const next = await resaRequest<NotificationItem[]>("/v1/notifications?limit=20");
      if (mountedRef.current) {
        setItems(Array.isArray(next) ? next : []);
        setLoadError(false);
      }
    } catch {
      if (mountedRef.current) setLoadError(true);
    } finally {
      loadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void load();
    const supabase = createClient();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let disposed = false;
    void supabase.auth.getUser().then(({ data, error }) => {
      if (disposed) return;
      if (error || !data.user) {
        if (error) setLoadError(true);
        return;
      }
      channel = supabase
        .channel("zion-notifications-" + data.user.id)
        .on("postgres_changes", {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: "user_id=eq." + data.user.id,
        }, (payload) => {
          if (payload.eventType === "INSERT") {
            const next = payload.new as NotificationItem;
            // Incoming calls use the dedicated RESA call surface and ringtone.
            // Do not duplicate them as generic notification-bell alerts.
            if (next.type.startsWith("resa.call.")) return;
            setItems((current) => [next, ...current.filter((item) => item.id !== next.id)].slice(0, 20));
            playNotificationAlert("notification", alertPreferencesRef.current);
          } else {
            void load();
          }
        })
        .subscribe((status) => {
          if (!mountedRef.current) return;
          if (status === "SUBSCRIBED") {
            setRealtimeConnected(true);
            setLoadError(false);
            void load();
          }
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            setRealtimeConnected(false);
            setLoadError(true);
          }
        });
    }).catch(() => {
      if (mountedRef.current) setLoadError(true);
    });
    return () => {
      disposed = true;
      mountedRef.current = false;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [load]);

  useEffect(() => {
    // Realtime is the primary delivery path. Poll only while disconnected.
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const timer = realtimeConnected ? null : window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      if (timer !== null) window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [load, realtimeConnected]);

  useEffect(() => {
    let active = true;
    void resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences")
      .then(async (preferences) => {
        if (!active) return;
        const style = preferences.sound_style ?? "soft";
        alertPreferencesRef.current = { ...preferences, sound_style: style };
        soundStyleRef.current = style;
        setSoundStyle(style);
        // Existing browser subscriptions represent prior explicit consent. Keep
        // their server-side push channel preference in sync after this upgrade.
        if (pushEnabled && !(preferences.channels ?? []).includes("push")) {
          const channels = [...new Set([...(preferences.channels ?? ["in_app"]), "push"])];
          const updated = await resaRequest<NotificationAlertPreferences>("/v1/notifications/preferences", {
            method: "PATCH",
            body: JSON.stringify({ channels }),
          });
          if (active) alertPreferencesRef.current = { ...alertPreferencesRef.current, ...updated, channels };
        }
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [pushEnabled]);

  async function changeSoundStyle(value: NonNullable<NotificationAlertPreferences["sound_style"]>) {
    const previous = soundStyleRef.current;
    soundStyleRef.current = value;
    alertPreferencesRef.current = { ...alertPreferencesRef.current, sound_style: value };
    setSoundStyle(value);
    setSoundSaving(true);
    try {
      await resaRequest("/v1/notifications/preferences", {
        method: "PATCH",
        body: JSON.stringify({ sound_style: value }),
      });
      if (value !== "silent") playNotificationAlert("notification", alertPreferencesRef.current);
    } catch {
      soundStyleRef.current = previous;
      alertPreferencesRef.current = { ...alertPreferencesRef.current, sound_style: previous };
      setSoundStyle(previous);
      setPushMessage("Não foi possível guardar a preferência de som.");
    } finally {
      setSoundSaving(false);
    }
  }

  const unread = items.filter((item) => !item.read_at).length;

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: MouseEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function markAllRead() {
    if (!unread || busy) return;
    setBusy(true);
    try {
      await resaRequest("/v1/notifications/read-all", { method: "POST" });
      setItems((current) => current.map((item) => ({ ...item, read_at: new Date().toISOString() })));
      setLoadError(false);
    } catch {
      setLoadError(true);
    } finally {
      setBusy(false);
    }
  }

  async function markRead(id: string) {
    try {
      await resaRequest("/v1/notifications/" + encodeURIComponent(id) + "/read", { method: "PATCH" });
      setItems((current) => current.map((item) => item.id === id ? { ...item, read_at: new Date().toISOString() } : item));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }

  function notificationDestination(item: NotificationItem) {
    const data = item.data ?? {};
    const value = (key: string) => typeof data[key] === "string" ? String(data[key]) : "";
    const conversationId = value("conversation_id");
    const contentId = value("content_id");
    if (conversationId) return "/resa/messages?conversation=" + encodeURIComponent(conversationId);
    if (contentId) return "/resa?post=" + encodeURIComponent(contentId);
    if (value("live_id")) return "/resa/live?live=" + encodeURIComponent(value("live_id"));
    if (value("event_id")) return "/resa/events?event=" + encodeURIComponent(value("event_id"));
    if (value("prayer_id")) return "/resa/prayer?prayer=" + encodeURIComponent(value("prayer_id"));
    if (item.type === "resa.follow" && value("actor_id")) return "/resa/profile/" + encodeURIComponent(value("actor_id"));
    if (item.type.startsWith("resa.message")) return "/resa/messages";
    if (item.type.startsWith("resa.")) return "/resa";
    return "/notifications";
  }

  function openNotification(item: NotificationItem) {
    setOpen(false);
    void markRead(item.id);
    router.push(notificationDestination(item));
  }

  function openCallAction(item: NotificationItem, action: "call" | "message") {
    const data = item.data ?? {};
    const conversationId = typeof data.conversation_id === "string" ? data.conversation_id : "";
    if (!conversationId) {
      openNotification(item);
      return;
    }
    const kind = data.kind === "video" || item.type.endsWith(".video") ? "video" : "audio";
    const destination = "/resa/messages?conversation=" + encodeURIComponent(conversationId);
    setOpen(false);
    void markRead(item.id);
    router.push(action === "call" ? destination + "&call=" + kind + "&call_request=" + Date.now().toString() : destination);
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={unread ? `${t("notifAll")}: ${unread} por ler` : t("notifAll")}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--zion-border)] bg-white text-[var(--zion-muted)] shadow-[var(--zion-shadow-sm)] transition hover:border-[var(--zion-sky)] hover:bg-[var(--zion-light)] hover:text-[var(--zion-primary)]"
      >
        <span aria-hidden="true" className="text-lg">🔔</span>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(380px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[var(--zion-border)] bg-white shadow-[var(--zion-shadow-lg)]">
          <div className="border-b border-[var(--zion-border)] px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-[var(--zion-dark)]">{t("notifAll")}</p>
                <p className="text-[11px] text-[var(--zion-muted)]">{unread ? `${unread} por ler` : t("notifEverythingOk")}</p>
              </div>
              {unread > 0 && <button onClick={() => void markAllRead()} disabled={busy} className="text-xs font-semibold text-[var(--zion-primary)] hover:text-[var(--zion-primary-deep)]">{t("notifAllRead")}</button>}
            </div>
            <div className="mt-3 rounded-xl border border-[var(--zion-border)] bg-white p-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--zion-dark)]">{t("notifSound")}</p>
                  <p className="mt-1 text-[11px] text-[var(--zion-muted)]">Escolhe e ouve o estilo do alerta.</p>
                </div>
                <select
                  aria-label={t("notifSoundStyle")}
                  value={soundStyle}
                  disabled={soundSaving}
                  onChange={(event) => void changeSoundStyle(event.target.value as NonNullable<NotificationAlertPreferences["sound_style"]>)}
                  className="max-w-[145px] rounded-lg border border-[var(--zion-border)] bg-white px-2 py-2 text-xs text-[var(--zion-dark)] disabled:opacity-60"
                >
                  <option value="soft">Suave</option>
                  <option value="chime">Sino</option>
                  <option value="classic">Clássico</option>
                  <option value="silent">Sem som</option>
                </select>
              </div>
              {soundSaving && <p className="mt-2 text-[10px] text-[var(--zion-muted)]">A guardar preferência…</p>}
            </div>
            <div className="mt-3 rounded-xl border border-[var(--zion-border)] bg-slate-50 p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[var(--zion-dark)]">{t("notifThisDevice")}</p>
                  <p className="mt-1 text-[11px] leading-4 text-[var(--zion-muted)]">{pushEnabled ? "Ativadas neste dispositivo." : "Ativa para receber alertas mesmo quando não estás com o RESA aberto."}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void togglePush()}
                  disabled={pushBusy || (!pushPublicKey && !pushEnabled)}
                  className="shrink-0 rounded-lg bg-[var(--zion-primary)] px-3 py-2 text-[11px] font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {pushBusy ? "A configurar…" : pushEnabled ? "Desativar" : "Ativar"}
                </button>
              </div>
              {pushMessage && <p role="status" className="mt-2 text-xs leading-5 text-[var(--zion-muted)]">{pushMessage}</p>}
              {!pushPublicKey && !pushEnabled && <p className="mt-2 text-[11px] text-[var(--zion-muted)]">A configuração das chaves ainda não está concluída.</p>}
            </div>
            <div className="mt-3 flex justify-end">
              <Link href="/resa/settings/notifications" onClick={() => setOpen(false)} className="text-xs font-semibold text-[var(--zion-primary)] hover:underline">{t("notifMoreSettings")}</Link>
            </div>
          </div>
          {loadError && <div role="status" className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">A ligação às notificações está instável. O sistema tentará atualizar novamente.</div>}\n          <div className="max-h-80 overflow-y-auto">
            {!items.length && <p className="px-5 py-10 text-center text-sm text-[var(--zion-muted)]">{loadError ? "Não foi possível atualizar as notificações." : t("notifNone")}</p>}
            {items.map((item) => {
              const data = item.data ?? {};
              const conversationId = typeof data.conversation_id === "string" ? data.conversation_id : "";
              const isMessage = item.type.startsWith("resa.message");
              const isCall = item.type.startsWith("resa.call.");
              return (
                <div key={item.id} className={`border-b border-[var(--zion-border)] ${item.read_at ? "bg-white" : "bg-[var(--zion-sky)]/5"}`}>
                  <button
                    type="button"
                    onClick={() => openNotification(item)}
                    aria-label={isMessage ? "Abrir mensagem de " + item.title : isCall ? "Abrir registo de chamada" : "Abrir notificação"}
                    className="flex w-full items-start gap-3 px-4 py-3 text-left transition hover:bg-[var(--zion-light)]"
                  >
                    <span aria-hidden="true" className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base ${isMessage ? "bg-sky-50 text-sky-700" : isCall ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                      {isMessage ? "✉" : isCall ? "☎" : "🔔"}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="block truncate text-sm font-semibold text-[var(--zion-dark)]">{item.title}</span>
                        {!item.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--zion-gold)]" />}
                      </span>
                      <span className="mt-0.5 block text-xs leading-5 text-[var(--zion-muted)]">{item.body}</span>
                      {isMessage && <span className="mt-1 block text-[10px] font-semibold uppercase tracking-wide text-sky-700">Mensagem</span>}
                    </span>
                  </button>
                  {isCall && conversationId && (
                    <div className="flex flex-wrap gap-2 px-4 pb-3 pl-16">
                      <button
                        type="button"
                        onClick={() => openCallAction(item, "call")}
                        className="min-h-9 rounded-lg bg-[var(--zion-primary)] px-3 py-2 text-[11px] font-semibold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-sky)]"
                      >
                        Voltar a ligar
                      </button>
                      <button
                        type="button"
                        onClick={() => openCallAction(item, "message")}
                        className="min-h-9 rounded-lg border border-[var(--zion-border)] bg-white px-3 py-2 text-[11px] font-semibold text-[var(--zion-primary)] transition hover:bg-[var(--zion-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--zion-sky)]"
                      >
                        Enviar mensagem
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </div>
      )}
    </div>
  );
}
