"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { spiritualSearch } from "@/services/spiritual-chat";
import { resaRequest } from "@/lib/resa/api";
import { useTranslation } from "@/components/i18n";

type SpiritualResponse = ReturnType<typeof spiritualSearch>;
type BiblePassage = { reference: { book: string; chapter: number; verseStart?: number; verseEnd?: number }; text: string; verses?: string[]; translation: string; copyright?: string };
type Conversation = { id: string; title: string; created_at: string; updated_at: string };
type OrganizationMembership = { id: string; status: string; organization: { id: string; name: string } | null };
type StoredMessage = { id: string; role: "user" | "assistant"; content: string; payload?: Record<string, unknown>; created_at: string };

export default function SpiritualChat() {
  const { locale } = useTranslation();
  const copy = (() => {
    const pt = {
      title: {copy.title}, description: {copy.description},
      loading: {copy.loading}, saved: {copy.saved}, local: {copy.local},
      orgError: copy.orgError,
      localMultiple: "A resposta apresentada vem da pesquisa local. Seleciona a organização em que estás a atuar para activar também a assistência da IA.",
      localNone: copy.localNone,
      aiLocal: copy.aiLocal,
      aiEmpty: copy.aiEmpty,
      noOrg: copy.noOrg,
      noAI: copy.noAI,
      orgLabel: {copy.orgLabel}, orgPlaceholder: {copy.orgPlaceholder},
      input: "A tua pergunta espiritual", placeholder: "Ex.: O que diz a Bíblia sobre o sábado?", submit: {copy.submit}, previous: {copy.previous}, newChat: "Nova conversa"
    };
    const en = {
      title: "Bible and Spiritual Assistant", description: "Ask about Scripture, prayer, or spiritual life. Available answers include references for further study.",
      loading: "Loading history…", saved: "History synced to your account", local: "Not synced — available only in this session",
      orgError: "Your organization could not be verified. Local search remains available.",
      localMultiple: "This answer comes from local search. Select the organization you are acting in to enable AI assistance.",
      localNone: "This answer comes from local search. Expanded AI assistance requires an active, authorized institutional membership.",
      aiLocal: "AI is temporarily unavailable. The local answer is shown without adding unverified content.",
      aiEmpty: "Local search found no answer and AI is temporarily unavailable. No unsupported answer was generated.",
      noOrg: "No sufficiently grounded local answer was found. AI consultation requires an active, authorized organization.",
      noAI: "No sufficiently grounded answer was found locally. AI is unavailable; please try again later.",
      orgLabel: "Organization for AI assistance", orgPlaceholder: "Select an organization",
      input: "Your spiritual question", placeholder: "e.g. What does the Bible say about the Sabbath?", submit: "Search", previous: "Previous conversations", newChat: "New conversation"
    };
    const fr = {
      title: "Assistant biblique et spirituel", description: "Posez une question sur les Écritures, la prière ou la vie spirituelle. Les réponses incluent des références pour approfondir l’étude.",
      loading: "Chargement de l’historique…", saved: "Historique synchronisé avec votre compte", local: "Non synchronisé — disponible uniquement pendant cette session",
      orgError: "Impossible de vérifier votre organisation. La recherche locale reste disponible.",
      localMultiple: "Cette réponse provient de la recherche locale. Sélectionnez votre organisation pour activer l’assistance IA.",
      localNone: "Cette réponse provient de la recherche locale. L’assistance IA avancée nécessite une appartenance institutionnelle active et autorisée.",
      aiLocal: "L’IA est temporairement indisponible. La réponse locale est affichée sans contenu non vérifié.",
      aiEmpty: "La recherche locale n’a trouvé aucune réponse et l’IA est indisponible. Aucune réponse non fondée n’a été générée.",
      noOrg: "Aucune réponse locale suffisamment étayée. La consultation de l’IA nécessite une organisation active et autorisée.",
      noAI: "Aucune réponse suffisamment étayée n’a été trouvée. L’IA est indisponible ; veuillez réessayer plus tard.",
      orgLabel: "Organisation pour l’assistance IA", orgPlaceholder: "Sélectionner une organisation",
      input: "Votre question spirituelle", placeholder: "Ex. : Que dit la Bible sur le sabbat ?", submit: "Rechercher", previous: "Conversations précédentes", newChat: "Nouvelle conversation"
    };
    const es = {
      title: "Asistente bíblico y espiritual", description: "Haz preguntas sobre las Escrituras, la oración o la vida espiritual. Las respuestas incluyen referencias para seguir estudiando.",
      loading: "Cargando historial…", saved: "Historial sincronizado con tu cuenta", local: "No sincronizado — disponible solo durante esta sesión",
      orgError: "No se pudo validar tu organización. La búsqueda local sigue disponible.",
      localMultiple: "Esta respuesta procede de la búsqueda local. Selecciona tu organización para activar también la asistencia de IA.",
      localNone: "Esta respuesta procede de la búsqueda local. La asistencia ampliada requiere una afiliación institucional activa y autorizada.",
      aiLocal: "La IA no está disponible temporalmente. Se muestra la respuesta local sin añadir contenido no verificado.",
      aiEmpty: "La búsqueda local no encontró respuesta y la IA no está disponible. No se generó una respuesta sin fundamento.",
      noOrg: "No se encontró una respuesta local suficientemente fundamentada. La consulta de IA requiere una organización activa y autorizada.",
      noAI: "No se encontró una respuesta suficientemente fundamentada. La IA no está disponible; inténtalo más tarde.",
      orgLabel: "Organización para la asistencia de IA", orgPlaceholder: "Selecciona una organización",
      input: "Tu pregunta espiritual", placeholder: "Ej.: ¿Qué dice la Biblia sobre el sábado?", submit: "Buscar", previous: "Conversaciones anteriores", newChat: "Nueva conversación"
    };
    return locale === "en" ? en : locale === "fr" ? fr : locale === "es" ? es : pt;
  })();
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

  async function send(event?: FormEvent) {
    event?.preventDefault();
    const question = message.trim();
    if (!question || loading) return;

    const local = spiritualSearch(question);
    setMessage("");
    setPassages([]);
    setPassageNotice(null);
    setAiNotice(null);
    setResponse(local);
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
          ? copy.localMultiple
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
        id: "local-user-" + crypto.randomUUID(),
        role: "user",
        content: question,
        created_at: new Date().toISOString(),
      }, {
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
    <section className="relative isolate max-w-4xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#0b1018] p-5 text-slate-100 shadow-[0_28px_90px_rgba(0,0,0,0.38)] sm:p-8">
      <div className="h-1 w-16 rounded-full bg-gradient-to-r from-[#c8a24a] via-[#f0d58a] to-transparent" />
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold tracking-tight text-[#f2dca2]">Assistente bíblico e espiritual</h2>
        <span role="status" className="text-xs text-slate-400">
          {persistenceStatus === "loading" || historyLoading ? "A carregar histórico…" : persistenceStatus === "saved" ? "Histórico sincronizado na tua conta" : "Não sincronizado — disponível apenas nesta sessão"}
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        Faz uma pergunta sobre as Escrituras, oração ou vida espiritual. As respostas disponíveis incluem referências para continuares o estudo.
      </p>

      {conversations.length > 0 && (
        <div className="mt-5 rounded-xl border border-white/10 p-3">
          <p className="mb-2 text-xs font-semibold text-slate-400">Conversas anteriores</p>
          <div className="flex flex-wrap gap-2">
            {conversations.map((item) => (
              <button key={item.id} type="button" onClick={() => void openConversation(item)}
                aria-pressed={conversationId === item.id}
                className={"rounded-lg border px-3 py-2 text-xs " + (conversationId === item.id ? "border-[#c8a24a] bg-[#2b261b]" : "border-white/10")}>
                {item.title}
              </button>
            ))}
            <button type="button" onClick={() => { setConversationId(null); setMessages([]); setResponse(null); setPassages([]); setPersistenceStatus("saved"); }}
              className="rounded-lg border border-dashed border-white/10 px-3 py-2 text-xs">{copy.newChat}</button>
          </div>
        </div>
      )}

      {messages.length > 0 && (
        <div className="mt-5 space-y-3" aria-label="Histórico da conversa">
          {messages.map((item) => (
            <div key={item.id} className={"rounded-xl p-4 text-sm leading-6 " + (item.role === "user" ? "ml-6 bg-[#202a36] text-slate-100" : "mr-6 border border-white/10 bg-[#141b25] text-slate-100")}>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">{item.role === "user" ? "A tua pergunta" : "ZION"}</p>
              <p className="whitespace-pre-line">{item.content}</p>
            </div>
          ))}
        </div>
      )}

      {memberships.length > 1 && (
        <label className="mt-5 block text-sm text-slate-400">
          Organização para consulta da IA
          <select value={selectedOrganizationId} onChange={(event) => setSelectedOrganizationId(event.target.value)} className="mt-2 w-full rounded-xl border border-white/10 bg-[#141b25] p-3 text-slate-100">
            <option value="">Seleciona uma organização</option>
            {memberships.map((membership) => membership.organization && (
              <option key={membership.id} value={membership.organization.id}>{membership.organization.name}</option>
            ))}
          </select>
        </label>
      )}
      {aiNotice && <p role="status" className="mt-3 rounded-xl border border-white/10 bg-[#111923] p-3 text-sm text-slate-400">{aiNotice}</p>}

      <form onSubmit={(event) => send(event)} className="mt-6 flex flex-col gap-3 sm:flex-row">
        <input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500}
          placeholder={copy.placeholder} aria-label={copy.input}
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#111923] p-4 text-slate-100 outline-none transition focus:border-[#c8a24a] focus:bg-[#141b25] focus:ring-4 focus:ring-[#c8a24a]/15" />
        <button type="submit" disabled={!message.trim() || loading}
          className="rounded-xl bg-[#b88f3c] px-6 py-4 font-semibold text-white shadow-sm transition hover:bg-[#d1aa58] disabled:cursor-not-allowed disabled:opacity-50">
          Pesquisar
        </button>
      </form>

      {response && (
        <div aria-live="polite" className="mt-8 rounded-2xl border border-white/10 bg-[#111923] p-5 sm:p-6">
          <h3 className="text-xl font-bold text-slate-100">{response.title}</h3>
          <span className="mt-2 inline-flex rounded-full border border-white/10 bg-[#141b25] px-3 py-1 text-xs text-slate-400">
            {response.intent === "bible" ? "Estudo bíblico" : response.intent === "prayer" ? "Oração" : response.intent === "sabbath_school" ? "Escola Sabatina" : response.intent === "platform" ? "Conhecimento da plataforma" : "Estudo espiritual"}
          </span>
          <p className="mt-4 whitespace-pre-line leading-7 text-slate-100">{response.answer}</p>

          {response.references.length > 0 && (
            <div className="mt-5 rounded-xl border border-white/10 bg-[#141b25] p-4">
              <p className="mb-2 text-sm font-semibold text-slate-100">Passagens para consultar</p>
              {response.references.map((reference) => <p key={reference} className="py-1 text-sm text-slate-400">📖 {reference}</p>)}
            </div>
          )}
          {passages.length > 0 && (
            <div className="mt-4 space-y-3">
              <p className="text-sm font-semibold text-slate-100">Texto bíblico consultado · {passages[0].translation}</p>
              {passages.map((passage, index) => (
                <article key={passage.reference.book + passage.reference.chapter + "-" + index} className="rounded-xl border border-white/10 bg-[#141b25] p-4">
                  <h4 className="mb-2 font-semibold text-[#e8d19a]">{passage.reference.book} {passage.reference.chapter}{passage.reference.verseStart ? ":" + passage.reference.verseStart + (passage.reference.verseEnd && passage.reference.verseEnd !== passage.reference.verseStart ? "–" + passage.reference.verseEnd : "") : ""}</h4>
                  {passage.verses?.length ? passage.verses.map((verse, verseIndex) => <p key={verseIndex} className="mb-2 text-sm leading-6 text-slate-100">{verse}</p>) : <p className="text-sm leading-6 text-slate-100">{passage.text}</p>}
                  {passage.copyright && <p className="mt-2 text-xs text-slate-400">{passage.copyright}</p>}
                </article>
              ))}
            </div>
          )}
          {passageNotice && <p role="status" className="mt-4 rounded-xl bg-[#141b25] p-3 text-sm text-slate-400">{passageNotice}</p>}
          {response.nextSteps.length > 0 && (
            <div className="mt-5">
              <p className="font-semibold text-slate-100">Próximos passos</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-400">
                {response.nextSteps.map((step) => <li key={step}>{step}</li>)}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
