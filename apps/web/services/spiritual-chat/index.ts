import { searchKnowledge } from "@/data/knowledge";

export type SpiritualIntent = "prayer" | "bible" | "adventist_canon" | "sabbath_school" | "devotion" | "discipleship" | "platform" | "general_spiritual";

function normalize(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
}

function classify(question: string): SpiritualIntent {
  const value = normalize(question);
  if (/\\b(zion|resa|plataforma|modulo|modulos|arquitetura|funcionalidade|funcionalidades|tecnologia|sistema)\\b/.test(value)) return "platform";
  if (/\boracao\b|\borar\b|\bore\b/.test(value)) return "prayer";
  if (value.includes("escola sabatina") || value.includes("licao")) return "sabbath_school";
  if (value.includes("doutrina") || value.includes("crenca fundamental") || value.includes("manual da igreja")) return "adventist_canon";
  if (value.includes("devocional") || value.includes("reflexao")) return "devotion";
  if (value.includes("discipulado") || value.includes("crescer na fe")) return "discipleship";
  if (value.includes("biblia") || value.includes("versiculo") || value.includes("passagem") || value.includes("sabado") || value.includes("escritura")) return "bible";
  return "general_spiritual";
}

export function spiritualSearch(question: string) {
  const normalized = question.trim();
  if (!normalized) return { title: "Comece uma conversa", answer: "Escreva uma pergunta para começarmos.", references: [], type: "", intent: "general_spiritual" as SpiritualIntent, nextSteps: [], found: false };

  const result = searchKnowledge(normalized);
  const intent = classify(normalized);
  const nextSteps = intent === "prayer"
    ? ["Registar um pedido de oração", "Voltar à oração depois da conversa"]
    : intent === "sabbath_school"
      ? ["Continuar a lição", "Registar a reflexão"]
      : intent === "discipleship"
        ? ["Ver o próximo passo do discipulado", "Acompanhar o progresso"]
        : intent === "bible" || intent === "adventist_canon"
          ? ["Continuar o estudo", "Ler as passagens bíblicas no seu contexto"]
          : ["Explorar um estudo relacionado"];

  if (result) return { title: result.title, answer: result.content, references: result.references, type: result.type, intent, nextSteps, found: true };
  return {
    title: "Pesquisa espiritual",
    answer: "A pesquisa local não encontrou uma resposta suficientemente fundamentada. O ZION vai tentar complementar a pesquisa com o seu assistente de IA.",
    references: [],
    type: "",
    intent,
    nextSteps,
    found: false,
  };
}
