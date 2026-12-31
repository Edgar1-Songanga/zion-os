"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { spiritualSearch } from "@/services/spiritual-chat";
import { resaRequest } from "@/lib/resa/api";
import { createClient } from "@/lib/supabase/client";

type SpiritualResponse = ReturnType<typeof spiritualSearch>;
type BiblePassage = { reference: { book: string; chapter: number; verseStart?: number; verseEnd?: number }; text: string; verses?: string[]; translation: string; copyright?: string };
type Conversation = { id: string; title: string; organization_id: string | null; created_at: string; updated_at: string };
type OrganizationMembership = { id: string; status: string; organization: { id: string; name: string } | null };
type StoredMessage = { id: string; role: "user" | "assistant"; content: string; payload?: Record<string, unknown>; created_at: string };

function AlphaMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="currentColor" strokeOpacity=".55" strokeWidth="1.25" />
      <path d="M32 7.5 35.1 15l7.8 1.1-5.7 5.4 1.4 7.8-6.6-3.8-6.7 3.8 1.4-7.8-5.7-5.4 7.8-1.1L32 7.5Z" fill="#f6d77f" stroke="#fff0bd" strokeWidth=".7" />
      <path d="M17.5 31.5c4.1-5.5 8.4-6.5 12.1-4.3l4.2 3.1 5.2-1.9 5.2 2.1-5.3 1.6-4.8 4.3c-3.8 3.4-9.3 3.3-13.8.4l-4.1-2.7 1.3-2.6Z" fill="#f4f6fb" stroke="#dbe7f7" strokeWidth="1" />
      <path d="m39.4 29.2 5.7-2.8-2.1 4.5-3.6-1.7ZM21.5 28.6c-1.5-3.8-1.1-6.3.9-8.1 3.8 2.1 6.1 4.5 7.1 7.4" fill="#f4f6fb" stroke="#dbe7f7" strokeWidth="1" strokeLinejoin="round" />
      <path d="m44.8 26.4 4.3-3.2m-2.1 4.1 4.6-1.2m-5.5-1.1 1.3-4.1" stroke="#a7c96a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M9.5 45.5c7.5-2.4 15.2-.7 22.5 5.1 7.3-5.8 15-7.5 22.5-5.1v9.1c-7.7-2.3-15.2-.4-22.5 5.1-7.3-5.5-14.8-7.4-22.5-5.1v-9.1Z" fill="#c9973e" fillOpacity=".24" stroke="#e8c66e" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M32 50.6v9.1M14.5 48.9c4.2.1 8.4 1.2 12.3 3.3m22.7-3.3c-4.2.1-8.4 1.2-12.3 3.3" stroke="#f5d98d" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

function CodeSnippet({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/10 bg-[#080b12] text-left">
      <div className="flex items-center justify-between border-b border-white/[0.07] bg-white/[0.035] px-3 py-2">
        <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">{language || "Código"}</span>
        <button type="button" onClick={() => void copyCode()} className="rounded-md border border-white/10 px-2.5 py-1 text-[10px] font-medium text-slate-300 transition hover:border-[#d7b45e]/40 hover:text-[#f1d99b]" aria-label="Copiar bloco de código">{copied ? "Copiado" : "Copiar código"}</button>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-6 text-slate-200 sm:text-[13px]"><code>{code}</code></pre>
    </div>
  );
}

function renderInline(text: string) {
  const tokenPattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\x60[^\x60]+\x60|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<]+)/g;
  return text.split(tokenPattern).filter(Boolean).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index} className="font-semibold text-white">{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("\x60") && part.endsWith("\x60")) return <code key={index} className="rounded-md border border-white/10 bg-black/20 px-1.5 py-0.5 text-[0.92em]">{part.slice(1, -1)}</code>;
    const markdownLink = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    const bareUrl = part.match(/^https?:\/\/[^\s<]+$/);
    const href = markdownLink?.[2] ?? bareUrl?.[0];
    if (href) {
      try {
        const parsed = new URL(href);
        if (parsed.protocol === "https:" || parsed.protocol === "http:") {
          return <a key={index} href={parsed.href} target="_blank" rel="noopener noreferrer nofollow" className="break-all font-medium text-[#e5bd63] underline decoration-[#e5bd63]/40 underline-offset-4 hover:decoration-current">{markdownLink?.[1] ?? href}</a>;
        }
      } catch { /* Render malformed URLs as plain text. */ }
    }
    return <span key={index}>{part}</span>;
  });
}

function renderAnswer(content: string) {
  const lines = content.replace(/\r/g, "").split("\n");
  const blocks: React.ReactNode[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index += 1; continue; }

    if (line.startsWith("\x60\x60\x60")) {
      const language = line.slice(3).trim().split(/\s+/)[0] ?? "";
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("\x60\x60\x60")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(<CodeSnippet key={"code-" + blocks.length} language={language} code={codeLines.join("\n")} />);
      continue;
    }

    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      const Tag = heading[1].length === 1 ? "h3" : "h4";
      blocks.push(<Tag key={"heading-" + index} className="mb-2 mt-5 text-base font-semibold tracking-tight text-[#f1d99b] first:mt-0">{renderInline(heading[2])}</Tag>);
      index += 1;
      continue;
    }
    if (/^(---+|___+|\*\*\*+)$/.test(line)) {
      blocks.push(<hr key={"rule-" + index} className="my-5 border-white/10" />);
      index += 1;
      continue;
    }
    if (line.startsWith(">")) {
      const quote: string[] = [];
      while (index < lines.length && lines[index].trim().startsWith(">")) {
        quote.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(<blockquote key={"quote-" + index} className="my-4 border-l-2 border-[#d7b45e]/60 pl-4 text-slate-300">{quote.map((part, i) => <p key={i} className="mb-2 last:mb-0">{renderInline(part)}</p>)}</blockquote>);
      continue;
    }

    const isBullet = /^[-*+]\s+/.test(line), isNumbered = /^\d+[.)]\s+/.test(line);
    if (isBullet || isNumbered) {
      const ordered = isNumbered, items: string[] = [];
      while (index < lines.length) {
        const candidate = lines[index].trim();
        const match = ordered ? candidate.match(/^\d+[.)]\s+(.+)$/) : candidate.match(/^[-*+]\s+(.+)$/);
        if (!match) break;
        items.push(match[1]);
        index += 1;
      }
      blocks.push(ordered
        ? <ol key={"list-" + index} className="my-3 list-decimal space-y-2 pl-5 marker:text-[#d7b45e]">{items.map((item, i) => <li key={i} className="pl-1">{renderInline(item)}</li>)}</ol>
        : <ul key={"list-" + index} className="my-3 list-disc space-y-2 pl-5 marker:text-[#d7b45e]">{items.map((item, i) => <li key={i} className="pl-1">{renderInline(item)}</li>)}</ul>);
      continue;
    }

    const isTableRow = (value: string) => value.trim().startsWith("|") && value.trim().endsWith("|");
    if (isTableRow(line) && index + 1 < lines.length && /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(lines[index + 1].trim())) {
      const cells = (value: string) => value.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const headers = cells(line);
      index += 2;
      const rows: string[][] = [];
      while (index < lines.length && isTableRow(lines[index])) { rows.push(cells(lines[index])); index += 1; }
      blocks.push(<div key={"table-" + index} className="my-4 overflow-x-auto rounded-xl border border-white/10"><table className="w-full min-w-[360px] border-collapse text-left text-xs"><thead className="bg-white/[0.05]"><tr>{headers.map((cell, i) => <th key={i} className="border-b border-white/10 px-3 py-2.5 font-semibold text-[#f1d99b]">{renderInline(cell)}</th>)}</tr></thead><tbody>{rows.map((row, rowIndex) => <tr key={rowIndex} className="even:bg-white/[0.025]">{headers.map((_, cellIndex) => <td key={cellIndex} className="border-b border-white/[0.06] px-3 py-2.5 align-top text-slate-200">{renderInline(row[cellIndex] ?? "")}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }

    const paragraph = [line];
    index += 1;
    while (index < lines.length) {
      const next = lines[index].trim();
      if (!next || /^#{1,3}\s+/.test(next) || next.startsWith("\x60\x60\x60") || next.startsWith(">") || /^[-*+]\s+/.test(next) || /^\d+[.)]\s+/.test(next) || /^(---+|___+|\*\*\*+)$/.test(next) || isTableRow(next)) break;
      paragraph.push(next);
      index += 1;
    }
    blocks.push(<p key={"paragraph-" + index} className="mb-3 last:mb-0">{renderInline(paragraph.join(" "))}</p>);
  }
  return blocks;
}
export default function SpiritualChat({ theme = "obsidian" }: { theme?: "obsidian" | "minimal" }) {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState<SpiritualResponse | null>(null);
  const [passages, setPassages] = useState<BiblePassage[]>([]);
  const [loading, setLoading] = useState(false);
  const [passageNotice, setPassageNotice] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [persistenceStatus, setPersistenceStatus] = useState<"loading" | "saved" | "local" | "ready">("loading");
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ name: string; avatarUrl: string | null }>({ name: "Tu", avatarUrl: null });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyResults, setHistoryResults] = useState<Conversation[] | null>(null);
  const [historySearchLoading, setHistorySearchLoading] = useState(false);
  const [copiedResponse, setCopiedResponse] = useState(false);

  async function openConversation(conversation: Conversation) {
    setHistoryLoading(true);
    setSelectedOrganizationId(conversation.organization_id ?? "");
    setConversationId(conversation.id);
    setResponse(null);
    setPassages([]);
    try {
      const result = await resaRequest<{ items: StoredMessage[] }>(
        "/v1/spiritual/chat/conversations/" + encodeURIComponent(conversation.id) + "/messages",
      );
      setMessages(result.items ?? []);
      const lastAssistant = [...(result.items ?? [])].reverse().find((item) => item.role === "assistant");
      const savedResponse = lastAssistant?.payload?.response as SpiritualResponse | undefined;
      if (savedResponse?.answer) {
        setResponse(savedResponse);
        const references = Array.isArray(savedResponse.references) ? savedResponse.references.slice(0, 4) : [];
        if (references.length) {
          const passageResults = await Promise.allSettled(
            references.map(async (reference) => {
              const found = await resaRequest<BiblePassage[]>(
                `/v1/spiritual/bible/search?q=${encodeURIComponent(reference)}&translation=almeida-livre`,
              );
              return found[0];
            }),
          );
          const availablePassages = passageResults.flatMap((entry) => {
            if (entry.status !== "fulfilled") return [];
            const passage = entry.value;
            return passage && (passage.text || passage.verses?.length) ? [passage] : [];
          });
          setPassages(availablePassages);
          if (!availablePassages.length) {
            setPassageNotice("As referências foram guardadas, mas o texto bíblico não está disponível neste momento.");
          }
        }
      }
      setPersistenceStatus("saved");
    } catch {
      setPersistenceStatus("local");
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    void createClient().auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      const metadata = data.user.user_metadata ?? {};
      setViewer({
        name: String(metadata.full_name ?? metadata.name ?? data.user.email?.split("@")[0] ?? "Tu"),
        avatarUrl: typeof metadata.avatar_url === "string" ? metadata.avatar_url : typeof metadata.picture === "string" ? metadata.picture : null,
      });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void resaRequest<{ memberships?: OrganizationMembership[] }>("/v1/identity/profile/access")
      .then((context) => {
        if (!active) return;
        const activeMemberships = (context.memberships ?? []).filter((item) => item.status === "ACTIVE" && item.organization?.id);
        setMemberships(activeMemberships);
        // Personal context is the default; institutional scope requires an explicit choice.
      })
      .catch(() => {
        // Institutional context is optional. Personal spiritual chat remains available.
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations" + (selectedOrganizationId ? "?organizationId=" + encodeURIComponent(selectedOrganizationId) : ""));
        if (!active) return;
        // Keep previous conversations private and out of the active transcript.
        // A conversation is opened only after an explicit user selection in History.
        setConversations(result.items ?? []);
        setPersistenceStatus("saved");
      } catch {
        if (active) setPersistenceStatus("local");
      } finally {
        if (active) setHistoryLoading(false);
      }
    })();
    return () => { active = false; };
  }, [selectedOrganizationId]);

  useEffect(() => {
    const term = historyQuery.trim();
    if (!historyOpen || !term) {
      setHistoryResults(null);
      setHistorySearchLoading(false);
      return;
    }
    let active = true;
    const timer = window.setTimeout(() => {
      setHistorySearchLoading(true);
      void resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations?q=" + encodeURIComponent(term) + (selectedOrganizationId ? "&organizationId=" + encodeURIComponent(selectedOrganizationId) : ""))
        .then((result) => { if (active) setHistoryResults(result.items ?? []); })
        .catch(() => { if (active) setHistoryResults(conversations.filter((item) => item.title.toLocaleLowerCase().includes(term.toLocaleLowerCase()))); })
        .finally(() => { if (active) setHistorySearchLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [historyOpen, historyQuery, conversations, selectedOrganizationId]);

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const question = message.trim();
    if (!question || loading) return;

    const local = spiritualSearch(question);
    setMessage("");
    setPassages([]);
    setPassageNotice(null);
    setAiNotice(null);
    setResponse(null);
    setMessages((current) => [...current, { id: "local-user-" + crypto.randomUUID(), role: "user", content: question, created_at: new Date().toISOString() }]);
    setLoading(true);

    let finalResponse = local;
    let responseSource: "local" | "ai" = "local";
    let activeConversationId = conversationId;
    const organizationId = selectedOrganizationId.trim();

    try {
      // Never infer institutional scope from membership count. Personal chat stays the default;
      // organization context is sent only after an explicit selection in the UI.
      // Every authenticated RESA/ZION user can use personal spiritual AI.
      // An organization is optional and is sent only when explicitly selected/available.
        const generated = await resaRequest<{ content: string; references?: string[]; provider?: string }>(
          "/v1/ai/chat",
          {
            method: "POST",
            body: JSON.stringify({
              ...(organizationId ? { organizationId } : {}),
              prompt: question,
              ...(activeConversationId ? { conversationId: activeConversationId } : {}),
            }),
          },
        );

        if (typeof generated.content !== "string" || !generated.content.trim()) {
          throw new Error("A IA não devolveu uma resposta válida.");
        }
        finalResponse = {
          ...local,
          title: "Resposta de ALPHA",
          answer: generated.content.trim(),
          references: Array.isArray(generated.references) ? generated.references : [],
          found: true,
        };
      responseSource = "ai";

      setResponse(finalResponse);
      setMessages((current) => [...current, {
        id: "local-assistant-" + crypto.randomUUID(),
        role: "assistant",
        content: finalResponse.answer,
        payload: { response: finalResponse, source: responseSource },
        created_at: new Date().toISOString(),
      }]);

      try {
        if (!activeConversationId) {
          const created = await resaRequest<Conversation>("/v1/spiritual/chat/conversations", {
            method: "POST",
            body: JSON.stringify({ title: question.slice(0, 120), ...(organizationId ? { organizationId } : {}) }),
          });
          activeConversationId = created.id;
          setConversationId(created.id);
          setConversations((current) => [created, ...current]);
        }
        await resaRequest(
          "/v1/spiritual/chat/conversations/" + encodeURIComponent(activeConversationId) + "/messages",
          {
            method: "POST",
            body: JSON.stringify({
              question,
              answer: finalResponse.answer,
              payload: { response: finalResponse, source: responseSource },
            }),
          },
        );
        setPersistenceStatus("saved");
        const refreshed = await resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations" + (organizationId ? "?organizationId=" + encodeURIComponent(organizationId) : ""));
        setConversations(refreshed.items ?? []);
      } catch {
        setPersistenceStatus("local");
      }

      if (finalResponse.references.length) {
        const results = await Promise.allSettled(
          finalResponse.references.slice(0, 4).map(async (reference) => {
            const found = await resaRequest<BiblePassage[]>(
              `/v1/spiritual/bible/search?q=${encodeURIComponent(reference)}&translation=almeida-livre`,
            );
            return found[0];
          }),
        );
        const available = results.flatMap((result) => {
          if (result.status !== "fulfilled") return [];
          const passage = result.value;
          return passage && (passage.text || passage.verses?.length) ? [passage] : [];
        });
        setPassages(available);
        if (!available.length) setPassageNotice("A resposta inclui referências, mas não foi possível carregar o texto bíblico neste momento.");
      }
    } catch {
      if (local.found) {
        // A local result is a valid, explicitly limited fallback. Keep it visible,
        // but clearly disclose that the AI service did not complete the request.
        setAiNotice("A IA está temporariamente indisponível. Esta resposta vem apenas da base local do ZION e não foi complementada pela IA.");
        finalResponse = local;
        responseSource = "local";
        setResponse(local);
        setMessages((current) => [...current, {
          id: "local-assistant-" + crypto.randomUUID(),
          role: "assistant",
          content: finalResponse.answer,
          payload: { response: finalResponse, source: responseSource },
          created_at: new Date().toISOString(),
        }]);
        try {
          if (!activeConversationId) {
            const created = await resaRequest<Conversation>("/v1/spiritual/chat/conversations", {
              method: "POST",
              body: JSON.stringify({ title: question.slice(0, 120), ...(organizationId ? { organizationId } : {}) }),
            });
            activeConversationId = created.id;
            setConversationId(created.id);
            setConversations((current) => [created, ...current]);
          }
          await resaRequest(
            "/v1/spiritual/chat/conversations/" + encodeURIComponent(activeConversationId) + "/messages",
            {
              method: "POST",
              body: JSON.stringify({
                question,
                answer: finalResponse.answer,
                payload: { response: finalResponse, source: responseSource },
              }),
            },
          );
          setPersistenceStatus("saved");
          const refreshed = await resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations" + (organizationId ? "?organizationId=" + encodeURIComponent(organizationId) : ""));
          setConversations(refreshed.items ?? []);
        } catch {
          setPersistenceStatus("local");
        }
      } else {
        // Do not manufacture an assistant answer or save an error as if it were
        // spiritual guidance. The notice is the only visible result on failure.
        setResponse(null);
        setAiNotice("Não foi possível obter uma resposta fundamentada: a base local não encontrou conteúdo adequado e o serviço de IA está temporariamente indisponível. A tua pergunta permanece na conversa; tenta novamente.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section data-spiritual-chat-theme={theme} className={"zion-spiritual-chat relative isolate w-full overflow-hidden rounded-[2rem] border shadow-[0_32px_100px_rgba(2,6,15,0.18)] " + (theme === "minimal" ? "zion-chat-minimal border-slate-200 bg-white text-slate-900" : "border-white/[0.11] bg-[#080d17] text-slate-100")}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-24 -top-32 h-80 w-80 rounded-full bg-[#d7b45e]/[0.09] blur-3xl" />
        <div className="absolute -bottom-36 -left-24 h-80 w-80 rounded-full bg-sky-500/[0.07] blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(135deg,rgba(255,255,255,0.025),transparent_42%,rgba(255,255,255,0.012))]" />
      </div>

      <header className="relative border-b border-white/[0.08] px-4 py-5 sm:px-7 sm:py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3.5">
            <div className="relative grid h-12 w-12 shrink-0 place-items-center rounded-[1.15rem] border border-[#e5bd63]/35 bg-gradient-to-br from-[#e8c66e]/20 via-[#172235] to-[#0b111c] shadow-[0_0_32px_rgba(229,184,75,0.12)]">
              <AlphaMark className="h-11 w-11 text-[#e5bd63]" />
              <span className="absolute -bottom-1 -right-1 h-3.5 w-3.5 rounded-full border-[3px] border-[#080d17] bg-emerald-400" />
            </div>
            <div className="min-w-0">
              <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#d7b45e] sm:text-[10px]">ZION · ALPHA · Guia espiritual</p>
              <h2 className="mt-0.5 truncate text-xl font-semibold tracking-tight text-white sm:text-2xl">Conversa com ALPHA</h2>
              <p className="mt-1 text-xs text-slate-400 sm:text-sm">Um espaço para perguntar, compreender e crescer na fé.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={()=>{setConversationId(null);setMessages([]);setResponse(null);setPassages([]);setPassageNotice(null);setAiNotice(null);setMessage("");setHistoryOpen(false);setPersistenceStatus("ready");}} className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-[#d7b45e]/35 hover:bg-[#d7b45e]/[0.08] hover:text-[#f3d98d]">
              <span className="text-base leading-none">＋</span><span className="hidden sm:inline">Nova conversa</span><span className="sm:hidden">Nova</span>
            </button>
            <button type="button" onClick={()=>setHistoryOpen((open)=>!open)} aria-expanded={historyOpen} aria-controls="zion-spiritual-history" className={"inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold transition "+(historyOpen?"border-[#d7b45e]/40 bg-[#d7b45e]/[0.12] text-[#f3d98d]":"border-white/10 bg-white/[0.045] text-slate-300 hover:border-white/20 hover:bg-white/[0.07]")}>
              <span aria-hidden="true">◷</span><span>Histórico</span>
            </button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-2"><span className={"h-1.5 w-1.5 rounded-full "+(loading?"animate-pulse bg-amber-300":"bg-emerald-400")} />{loading?"A preparar resposta":"Pronto para conversar"}</span>
          <span className="hidden text-slate-700 sm:inline">•</span>
          <span>{persistenceStatus==="loading"||historyLoading?"A sincronizar histórico…":persistenceStatus==="saved"?"Histórico associado à tua conta":persistenceStatus==="ready"?"Nova conversa · ainda sem mensagens":"Esta conversa ainda não foi sincronizada"}</span>
        </div>

        {historyOpen&&<section id="zion-spiritual-history" className="mt-5 rounded-2xl border border-white/10 bg-[#0b121e]/95 p-4 shadow-2xl backdrop-blur-2xl" aria-label="Histórico privado de conversas">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><h3 className="text-sm font-semibold text-white">As tuas conversas</h3><p className="mt-1 text-xs leading-5 text-slate-500">Privadas e visíveis apenas na tua conta.</p></div>
            <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] text-slate-400">{conversations.length} {conversations.length===1?"conversa":"conversas"}</span>
          </div>
          <div className="relative mt-4">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">⌕</span>
            <input value={historyQuery} onChange={(event)=>setHistoryQuery(event.target.value)} placeholder="Pesquisar títulos e mensagens…" aria-label="Pesquisar no histórico" className="w-full rounded-xl border border-white/10 bg-black/25 py-3 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#d7b45e]/50 focus:ring-2 focus:ring-[#d7b45e]/10" />
          </div>
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
            {(historyResults??conversations).map((item)=><button key={item.id} type="button" onClick={()=>{void openConversation(item);setHistoryOpen(false);setHistoryQuery("");}} aria-pressed={conversationId===item.id} className={"group flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition "+(conversationId===item.id?"border-[#d7b45e]/35 bg-[#d7b45e]/[0.09]":"border-white/[0.06] bg-white/[0.025] hover:border-white/15 hover:bg-white/[0.05]")}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.045] text-slate-400">◌</span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-200">{item.title}</span><span className="mt-1 block text-[10px] text-slate-500">{new Date(item.updated_at).toLocaleDateString()}</span></span>
              <span className="text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-[#d7b45e]">→</span>
            </button>)}
            {historySearchLoading&&<p className="py-3 text-center text-xs text-slate-500">A pesquisar nas conversas…</p>}
            {!historyLoading&&!historySearchLoading&&(historyResults??conversations).length===0&&<div className="rounded-xl border border-dashed border-white/10 px-4 py-7 text-center"><p className="text-sm text-slate-400">{conversations.length===0?"Ainda não tens conversas guardadas.":"Não encontrei conversas com esse termo."}</p><p className="mt-1 text-xs text-slate-600">As tuas próximas conversas ficarão disponíveis aqui.</p></div>}
          </div>
        </section>}
      </header>

      <div className="relative px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
        <main className="mx-auto w-full max-w-4xl" aria-label="Conversa com o Assistente Espiritual">
          {messages.length===0&&!response&&<div className="relative flex min-h-[340px] flex-col items-center justify-center overflow-hidden rounded-[1.7rem] border border-white/[0.07] bg-gradient-to-b from-white/[0.035] to-white/[0.012] px-5 py-10 text-center sm:min-h-[390px] sm:px-10">
            <div aria-hidden="true" className="absolute left-1/2 top-12 h-36 w-36 -translate-x-1/2 rounded-full bg-[#d7b45e]/[0.08] blur-3xl" />
            <div className="relative grid h-[4.5rem] w-[4.5rem] place-items-center rounded-[1.5rem] border border-[#e5bd63]/30 bg-gradient-to-br from-[#d7b45e]/20 via-[#162238] to-[#0a111d] shadow-[0_12px_45px_rgba(0,0,0,0.25)]"><AlphaMark className="h-16 w-16 text-[#e5bd63]" /></div>
            <p className="mt-6 text-[10px] font-bold uppercase tracking-[0.25em] text-[#d7b45e]">O teu espaço de reflexão</p>
            <h3 className="mt-2 max-w-xl text-2xl font-semibold tracking-tight text-white sm:text-3xl">O que gostarias de compreender hoje?</h3>
            <p className="mt-3 max-w-lg text-sm leading-7 text-slate-400">Podes perguntar sobre a Bíblia, a fé, a oração, a vida cristã ou qualquer questão que esteja no teu coração.</p>
            <div className="mt-7 grid w-full max-w-2xl gap-2 sm:grid-cols-3">
              {[["Bíblia","Explica João 3:16","⌘"],["Vida cristã","Como fortalecer a minha fé?","✧"],["Oração","Ajuda-me a preparar uma oração","☼"]].map(([label,prompt,icon])=><button key={prompt} type="button" onClick={()=>setMessage(prompt)} className="group rounded-2xl border border-white/[0.08] bg-[#0b121e]/80 p-3.5 text-left transition hover:-translate-y-0.5 hover:border-[#d7b45e]/35 hover:bg-[#d7b45e]/[0.055] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7b45e]/50"><span className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">{label}</span><span className="text-lg text-[#d7b45e]">{icon}</span></span><span className="mt-2 block text-xs leading-5 text-slate-300 group-hover:text-white">{prompt}</span></button>)}
            </div>
          </div>}

          {messages.filter((item,index)=>!(response&&item.role==="assistant"&&index===messages.length-1)).map((item)=><div key={item.id} className={"mb-5 flex items-end gap-2.5 sm:gap-3.5 "+(item.role==="user"?"flex-row-reverse":"flex-row")}>
            <div className={"grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-[1rem] border sm:h-10 sm:w-10 "+(item.role==="user"?"border-white/15 bg-slate-700/70":"border-[#d7b45e]/30 bg-gradient-to-br from-[#d7b45e]/20 to-[#142033] text-[#f4d98e]")}>{item.role==="user"&&viewer.avatarUrl?<img src={viewer.avatarUrl} alt="" className="h-full w-full object-cover"/>:item.role==="user"?<span className="text-xs font-semibold">{viewer.name.slice(0,1).toUpperCase()}</span>:<AlphaMark className="h-7 w-7 text-[#e5bd63]" />}</div>
            <div className={"max-w-[88%] rounded-[1.35rem] border px-4 py-3.5 shadow-lg sm:max-w-[78%] sm:px-5 "+(item.role==="user"?"rounded-br-md border-[#d7b45e]/20 bg-gradient-to-br from-[#8b6b2d]/20 to-[#121a27]":"rounded-bl-md border-white/[0.09] bg-[#111a28]/90")}>
              <div className={"mb-1.5 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.16em] "+(item.role==="user"?"justify-end text-slate-400":"text-[#d7b45e]")}>{item.role==="user"?viewer.name:"ZION IA"}{item.role==="assistant"&&<span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-2 py-0.5 text-[8px] tracking-normal text-emerald-300">Assistente</span>}</div>
              {item.role === "assistant" ? <div className="max-w-[72ch] break-words text-[13px] leading-7 text-slate-100 sm:text-sm">{renderAnswer(item.content)}</div> : <p className="whitespace-pre-line break-words text-[13px] leading-7 text-slate-100 sm:text-sm">{item.content}</p>}
            </div>
          </div>)}

          {loading&&<div className="mb-5 flex items-end gap-3" role="status" aria-live="polite"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-[1rem] border border-[#d7b45e]/30 bg-[#d7b45e]/10 text-lg text-[#f4d98e]">✦</div><div className="rounded-[1.35rem] rounded-bl-md border border-[#d7b45e]/20 bg-[#111a28]/90 px-4 py-3.5"><p className="mb-2 text-[9px] font-bold uppercase tracking-[0.16em] text-[#d7b45e]">A preparar uma resposta</p><div className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#e5bd63]"/><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#e5bd63] [animation-delay:120ms]"/><span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#e5bd63] [animation-delay:240ms]"/></div></div></div>}

          {response&&<article aria-live="polite" className="mt-5 overflow-hidden rounded-[1.6rem] border border-[#d7b45e]/25 bg-gradient-to-br from-[#d7b45e]/[0.085] via-[#111a28] to-[#101a29] shadow-[0_18px_55px_rgba(0,0,0,0.2)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-4 sm:px-6"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl border border-[#d7b45e]/25 bg-[#d7b45e]/10 text-[#f4d98e]">✦</span><h3 className="text-sm font-semibold text-white">{response.title}</h3></div><div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-400">{response.intent==="bible"?"Estudo bíblico":response.intent==="prayer"?"Oração":response.intent==="sabbath_school"?"Escola Sabatina":response.intent==="platform"?"Conhecimento da plataforma":"Estudo espiritual"}</span><button type="button" onClick={()=>{void navigator.clipboard.writeText(response.answer).then(()=>{setCopiedResponse(true);window.setTimeout(()=>setCopiedResponse(false),1800);}).catch(()=>setAiNotice("Não foi possível copiar automaticamente. Selecciona o texto da resposta para o copiar."));}} className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[10px] font-semibold text-slate-300 transition hover:border-[#d7b45e]/30 hover:text-[#f3d98d]" aria-label="Copiar resposta"><span aria-hidden="true">▢</span>{copiedResponse?"Copiado":"Copiar resposta"}</button></div></div>
            <div className="px-4 py-5 text-[13px] leading-7 text-slate-100 sm:px-7 sm:py-7 sm:text-[15px] sm:leading-8"><div className="max-w-[72ch]">{renderAnswer(response.answer)}</div>
              {response.references.length>0&&<div className="mt-5 rounded-2xl border border-white/[0.07] bg-black/20 p-4"><p className="mb-3 text-[9px] font-bold uppercase tracking-[0.18em] text-[#d7b45e]">Passagens para consultar</p><div className="flex flex-wrap gap-2">{response.references.map((reference)=><span key={reference} className="rounded-full border border-[#d7b45e]/20 bg-[#d7b45e]/[0.07] px-3 py-1.5 text-xs text-[#f0d99e]">{reference}</span>)}</div></div>}
              {passages.length>0&&<div className="mt-5 space-y-3"><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-slate-500">Texto bíblico consultado · {passages[0].translation}</p>{passages.map((passage,index)=><article key={passage.reference.book+passage.reference.chapter+"-"+index} className="rounded-2xl border border-white/[0.07] bg-black/20 p-4"><h4 className="mb-2 text-sm font-semibold text-[#e8d19a]">{passage.reference.book} {passage.reference.chapter}{passage.reference.verseStart?":"+passage.reference.verseStart+(passage.reference.verseEnd&&passage.reference.verseEnd!==passage.reference.verseStart?"–"+passage.reference.verseEnd:""):""}</h4>{passage.verses?.length?passage.verses.map((verse,verseIndex)=><p key={verseIndex} className="mb-2 text-sm leading-7 text-slate-100">{verse}</p>):<p className="text-sm leading-7 text-slate-100">{passage.text}</p>}{passage.copyright&&<p className="mt-3 text-[10px] text-slate-500">{passage.copyright}</p>}</article>)}</div>}
              {passageNotice&&<p role="status" className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-xs leading-6 text-slate-400">{passageNotice}</p>}
              {response.nextSteps.length>0&&<div className="mt-5 border-t border-white/[0.07] pt-4"><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#d7b45e]">Continua a tua jornada</p><div className="mt-3 flex flex-wrap gap-2">{response.nextSteps.map((step)=><button key={step} type="button" onClick={()=>{setMessage(step);setAiNotice(null);}} className="rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 text-left text-xs leading-5 text-slate-300 transition hover:border-[#d7b45e]/35 hover:bg-[#d7b45e]/[0.06] hover:text-white">{step}<span className="ml-2 text-[#d7b45e]">↗</span></button>)}</div></div>}
            </div>
          </article>}
          {aiNotice&&<p role="status" className="mt-4 rounded-2xl border border-amber-400/15 bg-amber-400/[0.06] p-4 text-xs leading-6 text-amber-100/80">{aiNotice}</p>}
        </main>
      </div>

      {memberships.length>0&&<div className="relative border-t border-white/[0.07] px-4 py-3 sm:px-7"><label className="block text-xs text-slate-400">Âmbito da conversa<select value={selectedOrganizationId} onChange={(event)=>{const nextScope=event.target.value;if(nextScope!==selectedOrganizationId){setSelectedOrganizationId(nextScope);setConversationId(null);setMessages([]);setResponse(null);setPassages([]);setPassageNotice(null);setAiNotice(null);setMessage("");setHistoryOpen(false);setHistoryQuery("");setHistoryResults(null);setPersistenceStatus("ready");}}} className="mt-2 w-full max-w-md rounded-xl border border-white/10 bg-[#111923] p-3 text-sm text-white"><option value="">Conversa pessoal · privada</option>{memberships.map((membership)=>membership.organization&&<option key={membership.id} value={membership.organization.id}>{membership.organization.name}</option>)}</select><span className="mt-1 block text-[10px] text-slate-500">A conversa pessoal é a opção predefinida. Só é usado contexto institucional quando o seleccionas.</span></label></div>}

      <form onSubmit={(event)=>send(event)} className="zion-form relative border-t border-white/[0.08] bg-[#070b13]/95 p-3 backdrop-blur-2xl sm:p-5">
        <div className="mx-auto max-w-4xl">
          <div className="rounded-[1.5rem] border border-white/10 bg-[#111a28] p-2 shadow-[0_12px_42px_rgba(0,0,0,0.28)] transition focus-within:border-[#d7b45e]/45 focus-within:shadow-[0_0_0_3px_rgba(215,180,94,0.06)]">
            <textarea required value={message} onChange={(event)=>setMessage(event.target.value)} onKeyDown={(event)=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void send();}}} rows={2} maxLength={2000} placeholder="Escreve aqui a tua pergunta…" aria-label="A tua pergunta espiritual" className="max-h-36 min-h-[58px] w-full resize-y bg-transparent px-3 py-2.5 text-sm leading-6 text-white outline-none placeholder:text-slate-500" />
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-2 pt-2">
              <p className="text-[9px] text-slate-600">Enter para enviar · Shift + Enter para nova linha · {message.length}/2000</p>
              <button type="submit" disabled={!message.trim()||loading} className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#edcf79] to-[#b88a39] px-4 py-2.5 text-xs font-bold text-[#17120a] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"><span>{loading?"A responder…":"Enviar pergunta"}</span><span aria-hidden="true">↗</span></button>
            </div>
          </div>
          <p className="mt-2 text-center text-[9px] text-slate-600">ALPHA é um guia espiritual digital com IA. Ajuda-te a explorar e compreender; confirma sempre as referências nas Escrituras.</p>
        </div>
      </form>
    </section>
  );
}
