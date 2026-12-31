"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import CreatePost from "./CreatePost";
import FeedCard from "./FeedCard";
import FeedImpressionTracker from "./core/FeedImpressionTracker";
import ResaIcon from "./core/ResaIcon";
import { resaRequest } from "@/lib/resa/api";
import { createClient } from "@/lib/supabase/client";
import { useTranslation } from "@/components/i18n";

type FeedPage = { items: ResaContent[]; next_cursor: string | null; has_more: boolean };
type FeedMode = "for_you" | "following" | "latest";

type ResaContent = {
  id: string;
  author_id: string;
  type: string;
  title?: string | null;
  body?: string | null;
  visibility: string;
  language: string;
  created_at: string;
  media_type?: "image" | "video" | null;
  media_url?: string | null;
  viewer_reacted?: boolean;
  viewer_saved?: boolean;
  reaction_count?: number;
  comment_count?: number;
  share_count?: number;
  feed_item_id?: string;
  feed_item_type?: "content" | "repost" | "institutional";
  is_repost?: boolean;
  reposted_by_id?: string | null;
  reposted_by_display_name?: string | null;
  viewer_reposted?: boolean;
  is_institutional?: boolean;
  institution_name?: string;
  institution_type?: string;
  ministry_name?: string | null;
  starts_at?: string | null;
  ends_at?: string | null;
  location?: string | null;
  meeting_day?: number | null;
  meeting_time?: string | null;
  room_label?: string | null;
  activity_type?: string | null;
  institutional_status?: string | null;
};

function newestFirst(items: ResaContent[]): ResaContent[] {
  return [...items].sort((a, b) => {
    const aTime = Date.parse(a.created_at);
    const bTime = Date.parse(b.created_at);
    return (Number.isFinite(bTime) ? bTime : 0) - (Number.isFinite(aTime) ? aTime : 0);
  });
}

export default function ResaLiveFeed() {
  const { t } = useTranslation();
  const [items, setItems] = useState<ResaContent[]>([]);
  const [feedMode, setFeedMode] = useState<FeedMode>("for_you");
  const pendingModeRef = useRef<FeedMode | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [resettingMemory, setResettingMemory] = useState(false);
  const [feedOptionsOpen, setFeedOptionsOpen] = useState(false);
  const feedOptionsRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlightRef = useRef(false);
  const loadingMoreRef = useRef(false);
  const deepLinkHandledRef = useRef<string | null>(null);

  const load = useCallback(async (silent = false, requestedMode: FeedMode = feedMode) => {
    // Keep at most one request active; if the user switches tabs mid-request,
    // remember the latest mode and load it immediately after the current request.
    if (inFlightRef.current) {
      pendingModeRef.current = requestedMode;
      return;
    }
    inFlightRef.current = true;

    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const latest = await resaRequest<FeedPage>(`/v1/resa/feed?limit=30&mode=${requestedMode}`);
      setItems(latest.items);
      setNextCursor(latest.next_cursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("feedLoadError"));
    } finally {
      inFlightRef.current = false;
      setLoading(false);
      setRefreshing(false);
      const pendingMode = pendingModeRef.current;
      pendingModeRef.current = null;
      if (pendingMode && pendingMode !== requestedMode) void load(true, pendingMode);
    }
  }, [t, feedMode]);

  const resetFeedMemory = useCallback(async () => {
    if (!window.confirm("Limpar apenas os sinais de aprendizagem do feed? As suas denúncias e preferências de ocultação serão preservadas.")) return;
    setResettingMemory(true);
    try {
      await resaRequest("/v1/resa/feed-memory", { method: "DELETE" });
      setFeedMode("for_you");
      await load(true, "for_you");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível reiniciar a memória do feed.");
    } finally {
      setResettingMemory(false);
    }
  }, [load]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || inFlightRef.current || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    inFlightRef.current = true;
    setLoadingMore(true);
    setError(null);
    try {
      const page = await resaRequest<FeedPage>(
        `/v1/resa/feed?limit=30&mode=${feedMode}&before=${encodeURIComponent(nextCursor)}`,
      );
      setItems((current) => {
        const known = new Set(current.map((item) => item.feed_item_id || item.id));
        return [...current, ...page.items.filter((item) => !known.has(item.feed_item_id || item.id))];
      });
      setNextCursor(page.next_cursor);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("feedLoadError"));
    } finally {
      loadingMoreRef.current = false;
      inFlightRef.current = false;
      setLoadingMore(false);
      const pendingMode = pendingModeRef.current;
      pendingModeRef.current = null;
      if (pendingMode && pendingMode !== feedMode) void load(true, pendingMode);
    }
  }, [feedMode, nextCursor, t, load]);

  useEffect(() => {
    void load();

    // Keep the feed fresh without repeatedly waking the API for background tabs.
    // A single in-flight guard prevents overlapping requests on slow mobile links.
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    const interval = window.setInterval(refreshWhenVisible, 15_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    window.addEventListener("pageshow", refreshWhenVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
      window.removeEventListener("pageshow", refreshWhenVisible);
    };
  }, [load]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("resa-public-mural")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "resa_contents", filter: "visibility=eq.public" },
        () => {
          // Re-fetch through the authenticated API so profile details, visibility
          // rules and ranking metadata remain consistent with the normal feed path.
          if (document.visibilityState === "visible") void load(true);
        },
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [load]);

  useEffect(() => {
    function closeFeedOptions(event: MouseEvent) {
      if (!feedOptionsRef.current?.contains(event.target as Node)) setFeedOptionsOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setFeedOptionsOpen(false);
    }
    document.addEventListener("mousedown", closeFeedOptions);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeFeedOptions);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || loading) return;
    const postId = new URLSearchParams(window.location.search).get("post");
    if (!postId || deepLinkHandledRef.current === postId) return;

    const scrollToPublication = () => {
      window.setTimeout(() => {
        document.getElementById("resa-post-" + postId)?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 120);
    };

    const existing = items.find((item) => item.id === postId);
    if (existing) {
      deepLinkHandledRef.current = postId;
      scrollToPublication();
      return;
    }

    deepLinkHandledRef.current = postId;
    void resaRequest<ResaContent>("/v1/resa/content/" + encodeURIComponent(postId))
      .then((publication) => {
        setItems((current) => newestFirst([publication, ...current.filter((item) => item.id !== publication.id)]));
        scrollToPublication();
      })
      .catch(() => {
        // The publication may have been removed or may not be visible to this account.
      });
  }, [items, loading]);

  return (
    <div className="space-y-6">
      <CreatePost onPublished={() => void load(true)} />

      <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{t("now")}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#0C1A3D]">{t("communityWall")}</h2>
          <div className="mt-3 inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1" role="group" aria-label={t("feedType")}>
            <button type="button" aria-pressed={feedMode === "for_you"} onClick={() => setFeedMode("for_you")} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${feedMode === "for_you" ? "bg-white text-[#0C1A3D] shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{t("feedForYou")}</button>
            <button type="button" aria-pressed={feedMode === "following"} onClick={() => setFeedMode("following")} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${feedMode === "following" ? "bg-white text-[#0C1A3D] shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{t("feedFollowing")}</button>
            <button type="button" aria-pressed={feedMode === "latest"} onClick={() => setFeedMode("latest")} className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${feedMode === "latest" ? "bg-white text-[#0C1A3D] shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>{t("feedLatest")}</button>
          </div>
        </div>
        <div className="relative flex items-center" ref={feedOptionsRef}>
          <button
            type="button"
            onClick={() => setFeedOptionsOpen((open) => !open)}
            aria-label={t("feedOptions")}
            aria-haspopup="menu"
            aria-expanded={feedOptionsOpen}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0C1A3D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <ResaIcon name="more" size={18} />
          </button>
          {feedOptionsOpen && (
            <div role="menu" aria-label="Opções do mural" className="absolute right-0 top-[calc(100%+8px)] z-30 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_18px_48px_rgba(15,23,42,0.16)]">
              <button
                type="button"
                role="menuitem"
                onClick={() => { setFeedOptionsOpen(false); void load(true); }}
                disabled={refreshing}
                className="flex w-full items-center rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {refreshing ? t("refreshing") : t("refresh")}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => { setFeedOptionsOpen(false); void resetFeedMemory(); }}
                disabled={resettingMemory}
                className="flex w-full items-center rounded-xl px-3 py-3 text-left text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {resettingMemory ? t("resetting") : t("feedResetMemory")}
              </button>
            </div>
          )}
        </div>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2].map((item) => (
            <div key={item} className="animate-pulse rounded-[28px] border border-slate-200 bg-white p-7">
              <div className="h-10 w-10 rounded-2xl bg-slate-100" />
              <div className="mt-5 h-4 w-40 rounded bg-slate-100" />
              <div className="mt-3 h-4 w-full rounded bg-slate-100" />
              <div className="mt-2 h-4 w-3/4 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-[28px] border border-red-200 bg-white p-6">
          <p className="font-semibold text-red-800">{t("wallUpdateError")}</p>
          <p className="mt-1 text-sm text-red-600">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-4 rounded-xl bg-[#0C1A3D] px-4 py-2 text-sm font-semibold text-white">
            {t("tryAgain")}
          </button>
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="rounded-[28px] border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#0C1A3D]">
            <ResaIcon name="message" size={20} />
          </div>
          <h3 className="mt-4 font-semibold text-[#0C1A3D]">{t("emptyWallTitle")}</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">{t("emptyWallDescription")}</p>
        </div>
      )}

      {!loading && !error && items.map((item) => (
        <div key={item.feed_item_id || item.id}>
          {item.visibility === "public" && !item.is_institutional ? (
            <FeedImpressionTracker contentId={item.id}>
              <FeedCard content={item} />
            </FeedImpressionTracker>
          ) : <FeedCard content={item} />}
        </div>
      ))}

      {!loading && !error && nextCursor && (
        <div className="flex justify-center pb-4">
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            className="rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-[#0C1A3D] shadow-sm transition hover:border-slate-300 disabled:cursor-wait disabled:opacity-60"
          >
            {loadingMore ? t("loading") : t("feedLoadMore")}
          </button>
        </div>
      )}
    </div>
  );
}
