"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { spiritualSearch } from "@/services/spiritual-chat";
import { resaRequest } from "@/lib/resa/api";
import { createClient } from "@/lib/supabase/client";

type SpiritualResponse = ReturnType<typeof spiritualSearch>;
type BiblePassage = { reference: { book: string; chapter: number; verseStart?: number; verseEnd?: number }; text: string; verses?: string[]; translation: string; copyright?: string };
type Conversation = { id: string; title: string; created_at: string; updated_at: string };
type OrganizationMembership = { id: string; status: string; organization: { id: string; name: string } | null };
type StoredMessage = { id: string; role: "user" | "assistant"; content: string; payload?: Record<string, unknown>; created_at: string };

export default function SpiritualChat() {
  const [message, setMessage] = useState("");
  const [response, setResponse] = useState<SpiritualResponse | null>(null);
  const [passages, setPassages] = useState<BiblePassage[]>([]);
  const [loading, setLoading] = useState(false);
  const [passageNotice, setPassageNotice] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<StoredMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [persistenceStatus, setPersistenceStatus] = useState<"loading" | "saved" | "local">("loading");
  const [memberships, setMemberships] = useState<OrganizationMembership[]>([]);
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [aiNotice, setAiNotice] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ name: string; avatarUrl: string | null }>({ name: "Tu", avatarUrl: null });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyQuery, setHistoryQuery] = useState("");
  const [historyResults, setHistoryResults] = useState<Conversation[] | null>(null);
  const [historySearchLoading, setHistorySearchLoading] = useState(false);

  async function openConversation(conversation: Conversation) {
    setHistoryLoading(true);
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
      if (savedResponse?.answer) setResponse(savedResponse);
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
        if (activeMemberships.length === 1) setSelectedOrganizationId(activeMemberships[0].organization!.id);
      })
      .catch(() => {
        if (active) setAiNotice("Não foi possível validar a tua organização. A pesquisa local continua disponível.");
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const result = await resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations");
        if (!active) return;
        setConversations(result.items ?? []);
        if (result.items?.[0]) await openConversation(result.items[0]);
        else setPersistenceStatus("saved");
      } catch {
        if (active) setPersistenceStatus("local");
      } finally {
        if (active) setHistoryLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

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
      void resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations?q=" + encodeURIComponent(term))
        .then((result) => { if (active) setHistoryResults(result.items ?? []); })
        .catch(() => { if (active) setHistoryResults(conversations.filter((item) => item.title.toLocaleLowerCase().includes(term.toLocaleLowerCase()))); })
        .finally(() => { if (active) setHistorySearchLoading(false); });
    }, 250);
    return () => { active = false; window.clearTimeout(timer); };
  }, [historyOpen, historyQuery, conversations]);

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

    try {
      const availableMemberships = memberships.filter((item) => item.organization?.id);
      const organizationId = selectedOrganizationId || (availableMemberships.length === 1 ? availableMemberships[0].organization!.id : "");

      if (organizationId) {
        // Use the AI assistant for every question when an authorized organization
        // is selected; local knowledge remains the safe fallback if inference fails.
        const generated = await resaRequest<{ content: string; references?: string[]; provider?: string }>(
          "/v1/ai/chat",
          {
            method: "POST",
            body: JSON.stringify({
              organizationId,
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
          title: "Resposta do ZION",
          answer: generated.content.trim(),
          references: Array.isArray(generated.references) ? generated.references : [],
          found: true,
        };
        responseSource = "ai";
      } else {
        setAiNotice(availableMemberships.length > 1
          ? "A resposta apresentada vem da pesquisa local. Seleciona a organização em que estás a atuar para activar também a assistência da IA."
          : "A resposta apresentada vem da pesquisa local. A assistência ampliada por IA requer uma associação institucional activa e autorizada.");
        if (!local.found) {
          setResponse({
            ...local,
            answer: "Não encontrei uma resposta suficientemente fundamentada na pesquisa local. A consulta à IA requer uma organização activa e autorizada.",
          });
          return;
        }
      }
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
            body: JSON.stringify({ title: question.slice(0, 120) }),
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
        const refreshed = await resaRequest<{ items: Conversation[] }>("/v1/spiritual/chat/conversations");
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
        setAiNotice("A IA está temporariamente indisponível. É apresentada a resposta da base local, sem a complementar com conteúdo não verificado.");
        finalResponse = local;
        responseSource = "local";
        setResponse(local);
      } else {
        setAiNotice("A pesquisa local não encontrou uma resposta e a IA está temporariamente indisponível. Não foi gerada uma resposta sem fundamentação.");
        setResponse({
          ...local,
          answer: "Não encontrei uma resposta suficientemente fundamentada na base local. A IA não está disponível neste momento; tenta novamente mais tarde.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="relative isolate w-full overflow-hidden rounded-[2rem] border border-white/10 bg-[#070b13] text-slate-100 shadow-[0_30px_100px_rgba(0,0,0,0.5)]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(200,162,74,0.16),transparent_38%),radial-gradient(ellipse_at_bottom_left,rgba(35,75,112,0.2),transparent_42%)]" />
      <header className="relative border-b border-white/10 px-5 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 place-items-center rounded-2xl border border-[#e5bd63]/40 bg-gradient-to-br from-[#e8c66e]/25 to-[#7a571c]/10 text-3xl text-[#f4d98e] shadow-[0_0_35px_rgba(229,184,75,0.16)]">✦</div>
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d7b45e]">ZION OS · INTELIGÊNCIA ESPIRITUAL</p><h2 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Assistente Espiritual</h2><p className="mt-1 text-sm text-slate-400">Pergunte. Explore as Escrituras. Cresça na fé.</p></div>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-2 text-xs text-emerald-300"><span className="h-2 w-2 rounded-full bg-emerald-400" />{loading ? "A preparar resposta" : "Assistente disponível"}</div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">{persistenceStatus === "loading" || historyLoading ? "A carregar histórico…" : persistenceStatus === "saved" ? "Conversas guardadas na tua conta" : "Sessão local · não sincronizada"}</p>
          <button type="button" onClick={()=>setHistoryOpen((open)=>!open)} aria-expanded={historyOpen} aria-controls="zion-spiritual-history" className="inline-flex items-center gap-2 rounded-full border border-[#d7b45e]/30 bg-[#d7b45e]/[0.07] px-4 py-2 text-xs font-medium text-[#f0d99e] transition hover:bg-[#d7b45e]/15">
            <span aria-hidden="true">◷</span> {historyOpen ? "Fechar histórico" : "Histórico de conversas"} <span aria-hidden="true">{historyOpen ? "⌃" : "⌄"}</span>
          </button>
        </div>
        {historyOpen && <section id="zion-spiritual-history" className="mt-4 rounded-3xl border border-white/10 bg-[#0b111c]/95 p-4 shadow-2xl backdrop-blur-2xl" aria-label="Histórico privado de conversas">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-sm font-semibold text-slate-100">As tuas conversas</h3><p className="mt-1 text-xs text-slate-500">O histórico só aparece quando abres esta área.</p></div><button type="button" onClick={()=>{setConversationId(null);setMessages([]);setResponse(null);setPassages([]);setAiNotice(null);setHistoryOpen(false);setPersistenceStatus("saved");}} className="rounded-full border border-[#d7b45e]/35 px-3 py-2 text-xs text-[#f0d99e] hover:bg-[#d7b45e]/10">+ Nova conversa</button></div>
          <input value={historyQuery} onChange={(event)=>setHistoryQuery(event.target.value)} placeholder="Procurar nas conversas…" aria-label="Procurar no histórico de conversas" className="mt-4 w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-500 focus:border-[#d7b45e]/50" />
          <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
            {(historyResults ?? conversations).map((item)=><button key={item.id} type="button" onClick={()=>{void openConversation(item);setHistoryOpen(false);setHistoryQuery("");}} aria-pressed={conversationId===item.id} className={"flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left text-sm transition "+(conversationId===item.id?"border-[#d7b45e]/40 bg-[#d7b45e]/10 text-[#f0d99e]":"border-white/[0.07] bg-white/[0.025] text-slate-300 hover:border-white/20 hover:bg-white/[0.05]")}><span className="min-w-0 truncate">{item.title}</span><span className="shrink-0 text-[10px] text-slate-500">{new Date(item.updated_at).toLocaleDateString()}</span></button>)}
            {!historyLoading&&conversations.length===0&&<p className="py-5 text-center text-xs text-slate-500">Ainda não existem conversas guardadas.</p>}
            {historySearchLoading&&<p className="py-3 text-center text-xs text-slate-500">A procurar nas conversas…</p>}{!historyLoading&&!historySearchLoading&&(historyResults ?? conversations).length===0&&conversations.length>0&&<p className="py-5 text-center text-xs text-slate-500">Nenhuma conversa encontrada.</p>}
          </div>
        </section>}
      </header>
      <div className="relative grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_220px] lg:p-8">
        <main className="min-w-0">
          <div className="min-h-[300px] space-y-5" aria-label="Conversa com o Assistente Espiritual">
            {messages.length===0&&!response&&<div className="flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-white/10 bg-white/[0.025] px-6 py-10 text-center"><div className="mb-5 grid h-20 w-20 place-items-center rounded-[1.7rem] border border-[#e5bd63]/30 bg-gradient-to-br from-[#d7b45e]/20 to-[#142033] text-4xl text-[#f4d98e]">✧</div><h3 className="text-xl font-semibold">Como posso ajudar na tua jornada?</h3><p className="mt-2 max-w-md text-sm leading-6 text-slate-400">Pergunta sobre uma passagem bíblica, explora um tema de fé ou procura orientação para a vida cristã.</p><div className="mt-6 flex flex-wrap justify-center gap-2">{["Explica João 3:16","Como fortalecer a minha fé?","Ajuda-me a preparar uma oração"].map((prompt)=><button key={prompt} type="button" onClick={()=>setMessage(prompt)} className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs text-slate-300 hover:border-[#d7b45e]/40 hover:text-[#f3d98d]">{prompt}</button>)}</div></div>}
            {messages.filter((item,index)=>!(response&&item.role==="assistant"&&index===messages.length-1)).map((item)=><div key={item.id} className={"flex items-start gap-3 sm:gap-4 "+(item.role==="user"?"flex-row-reverse":"")}><div className={"grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-2xl border "+(item.role==="user"?"border-white/15 bg-slate-700/70":"border-[#d7b45e]/30 bg-gradient-to-br from-[#d7b45e]/25 to-[#172235] text-[#f4d98e]")}>{item.role==="user"&&viewer.avatarUrl?<img src={viewer.avatarUrl} alt="" className="h-full w-full object-cover"/>:item.role==="user"?<span className="text-sm font-semibold">{viewer.name.slice(0,1).toUpperCase()}</span>:<span className="text-xl">✦</span>}</div><div className={"min-w-0 max-w-[88%] rounded-3xl border px-4 py-3.5 shadow-lg backdrop-blur-xl sm:px-5 "+(item.role==="user"?"border-[#d7b45e]/20 bg-gradient-to-br from-[#8b6b2d]/20 to-white/[0.04]":"border-white/10 bg-white/[0.055]")}><div className={"mb-2 flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] "+(item.role==="user"?"justify-end text-slate-400":"text-[#d7b45e]")}>{item.role==="user"?viewer.name:"ZION IA"}{item.role==="assistant"&&<span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[9px] tracking-normal text-emerald-300">Assistente</span>}</div><p className="whitespace-pre-line text-sm leading-7 text-slate-100">{item.content}</p></div></div>)}
            {loading&&<div className="flex items-start gap-3 sm:gap-4" role="status" aria-live="polite"><div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-[#d7b45e]/30 bg-[#d7b45e]/10 text-xl text-[#f4d98e]">✦</div><div className="rounded-3xl border border-[#d7b45e]/20 bg-white/[0.055] px-5 py-4 backdrop-blur-xl"><p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#d7b45e]">ZION IA está a pensar</p><div className="flex items-center gap-1.5"><span className="h-2 w-2 animate-bounce rounded-full bg-[#e5bd63]"/><span className="h-2 w-2 animate-bounce rounded-full bg-[#e5bd63] [animation-delay:120ms]"/><span className="h-2 w-2 animate-bounce rounded-full bg-[#e5bd63] [animation-delay:240ms]"/></div></div></div>}
          </div>
          {response&&<div aria-live="polite" className="mt-5 rounded-3xl border border-[#d7b45e]/25 bg-gradient-to-br from-[#d7b45e]/[0.09] via-white/[0.045] to-[#172235]/60 p-5 shadow-xl backdrop-blur-2xl sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-semibold text-[#f3d98d]">{response.title}</h3><span className="rounded-full border border-white/10 bg-black/20 px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400">{response.intent==="bible"?"Estudo bíblico":response.intent==="prayer"?"Oração":response.intent==="sabbath_school"?"Escola Sabatina":response.intent==="platform"?"Conhecimento da plataforma":"Estudo espiritual"}</span></div><p className="mt-4 whitespace-pre-line text-sm leading-7 text-slate-100">{response.answer}</p>{response.references.length>0&&<div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#d7b45e]">Passagens para consultar</p><div className="flex flex-wrap gap-2">{response.references.map((reference)=><span key={reference} className="rounded-full border border-[#d7b45e]/20 bg-[#d7b45e]/[0.07] px-3 py-1.5 text-xs text-[#f0d99e]">{reference}</span>)}</div></div>}{passages.length>0&&<div className="mt-4 space-y-3"><p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Texto bíblico consultado · {passages[0].translation}</p>{passages.map((passage,index)=><article key={passage.reference.book+passage.reference.chapter+"-"+index} className="rounded-2xl border border-white/10 bg-black/20 p-4"><h4 className="mb-2 font-semibold text-[#e8d19a]">{passage.reference.book} {passage.reference.chapter}{passage.reference.verseStart?":"+passage.reference.verseStart+(passage.reference.verseEnd&&passage.reference.verseEnd!==passage.reference.verseStart?"–"+passage.reference.verseEnd:""):""}</h4>{passage.verses?.length?passage.verses.map((verse,verseIndex)=><p key={verseIndex} className="mb-2 text-sm leading-6 text-slate-100">{verse}</p>):<p className="text-sm leading-6 text-slate-100">{passage.text}</p>}{passage.copyright&&<p className="mt-2 text-xs text-slate-500">{passage.copyright}</p>}</article>)}</div>}{passageNotice&&<p role="status" className="mt-4 rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-slate-400">{passageNotice}</p>}{response.nextSteps.length>0&&<div className="mt-5"><p className="text-xs font-semibold uppercase tracking-wider text-[#d7b45e]">Continua a tua jornada</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-400">{response.nextSteps.map((step)=><li key={step}>{step}</li>)}</ul></div>}</div>}
          {aiNotice&&<p role="status" className="mt-4 rounded-2xl border border-amber-400/15 bg-amber-400/[0.06] p-4 text-sm leading-6 text-amber-100/80">{aiNotice}</p>}
        </main>
        <aside className="space-y-4"><div className="rounded-3xl border border-white/10 bg-white/[0.045] p-4 shadow-xl backdrop-blur-2xl"><p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d7b45e]">Explora também</p>{[["📖","Bíblia","Explora uma passagem"],["🙏","Oração","Organiza os teus pedidos"],["✧","Estudos bíblicos","Aprofunda um tema"],["☼","Reflexão diária","Reserva um momento"]].map(([icon,title,description])=><div key={title} className="mb-2 flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-black/15 px-3 py-3 last:mb-0"><span className="text-xl">{icon}</span><div><p className="text-sm font-medium text-slate-200">{title}</p><p className="text-[11px] text-slate-500">{description}</p></div></div>)}</div><div className="rounded-3xl border border-[#d7b45e]/20 bg-gradient-to-br from-[#d7b45e]/10 to-white/[0.025] p-4 backdrop-blur-2xl"><p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d7b45e]">Estudo com confiança</p><p className="mt-2 text-sm leading-6 text-slate-300">A IA ajuda a explorar as Escrituras, mas não substitui a leitura bíblica, o discernimento pessoal nem o acompanhamento pastoral.</p></div></aside>
      </div>
      {memberships.length>1&&<div className="relative border-t border-white/10 px-5 py-4 sm:px-8"><label className="block text-xs text-slate-400">Organização para consulta da IA<select value={selectedOrganizationId} onChange={(event)=>setSelectedOrganizationId(event.target.value)} className="mt-2 w-full max-w-md rounded-xl border border-white/10 bg-[#111923] p-3 text-sm text-white"><option value="">Seleciona uma organização</option>{memberships.map((membership)=>membership.organization&&<option key={membership.id} value={membership.organization.id}>{membership.organization.name}</option>)}</select></label></div>}
      <form onSubmit={(event)=>send(event)} className="relative border-t border-white/10 bg-black/20 p-4 backdrop-blur-xl sm:p-5"><div className="flex items-end gap-3 rounded-[1.6rem] border border-[#d7b45e]/35 bg-[#0c121d]/90 p-2 shadow-[0_0_35px_rgba(215,180,94,0.07)] transition focus-within:border-[#e8c66e]/70"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#d7b45e]/10 text-2xl text-[#e8c66e]">✦</span><input value={message} onChange={(event)=>setMessage(event.target.value)} maxLength={500} placeholder="Escreve a tua pergunta sobre a Bíblia, a fé ou a vida cristã…" aria-label="A tua pergunta espiritual" className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm text-white outline-none placeholder:text-slate-500"/><button type="submit" disabled={!message.trim()||loading} className="grid h-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#edcf79] to-[#ad7f2d] px-5 text-sm font-bold text-[#17120a] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Enviar ↗</button></div><p className="mt-3 text-center text-[10px] text-slate-600">Respostas fundamentadas · Privacidade protegida · ZION OS</p></form>
    </section>
  );
}
