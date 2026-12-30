export interface KnowledgeItem {
  id: string;
  title: string;
  content: string;
  references: string[];
  type: string;
  keywords?: string[];
}

const knowledgeBase: KnowledgeItem[] = [
  {
    id: "zion-platform-overview",
    title: "Conhecer a plataforma ZION OS e RESA",
    content:
      "ZION OS é uma plataforma digital integrada para administração institucional da Igreja Adventista do Sétimo Dia, serviços aos membros, crescimento espiritual, departamentos, comunicação, relatórios e apoio à decisão. RESA é a experiência comunitária e social ligada ao ecossistema ZION, com participação pública e social própria; uma pessoa pode participar no RESA sem ser membro institucional de uma igreja ou utilizador administrativo do ZION. A plataforma reúne identidade e perfis, organizações e unidades, membros e famílias, governação, secretaria, tesouraria e finanças, ministérios e departamentos, recursos espirituais, Bíblia, Escola Sabatina, oração, devoção, discipulado voluntário, perfis sociais, publicações, grupos, mensagens, media, notificações, tradução, auditoria, relatórios e inteligência artificial. A existência de uma área ou módulo não significa que todas as suas funções estejam concluídas ou ativadas em produção; o estado real deve ser confirmado no módulo e nos dados autorizados.",
    references: [],
    type: "platform",
    keywords: ["zion", "zion os", "plataforma", "sistema", "aplicacao", "aplicativo", "produto", "funcionalidades", "modulos", "modulo", "o que e o zion", "conhecer o zion", "resa", "ecossistema", "igreja", "institucional", "comunidade", "social"],
  },
  {
    id: "zion-platform-architecture",
    title: "Arquitetura técnica e organização do ZION",
    content:
      "A arquitetura documentada do ZION usa Next.js na aplicação web em apps/web, NestJS na API em apps/api, pacotes partilhados em packages, Supabase e PostgreSQL para autenticação e persistência em supabase, documentação em docs e documentation, automação em scripts e testes em tests. O backend está organizado como um monólito modular NestJS, com domínios separados e contratos explícitos; não deve criar sistemas concorrentes de identidade ou persistência. Os módulos registados no AppModule incluem Platform Admin, Platform, Identity, Spiritual, RESA, Notifications, AI, Organizations, Governance, Audit, Users, Media, Translation, HR/Payroll e Finance. Supabase Auth é a autoridade de identidade e Supabase/PostgreSQL é a autoridade de persistência institucional. A autorização deve ser validada no servidor por organização, pertença, função, permissões e âmbito; metadados editáveis pelo utilizador não concedem permissões. O AI Core é um serviço separado, chamado pela API do produto, e não deve ligar-se diretamente às bases de dados internas do ZION ou do MARKA.",
    references: [],
    type: "platform",
    keywords: ["arquitetura", "tecnologia", "tecnico", "stack", "nextjs", "next.js", "nestjs", "backend", "frontend", "api", "supabase", "postgres", "postgresql", "base de dados", "database", "monolito", "monolito modular", "appmodule", "codigo", "repositorio", "estrutura", "seguranca", "autorizacao", "permissoes", "identidade", "ai core"],
  },
  {
    id: "zion-platform-modules",
    title: "Módulos e responsabilidades do ZION OS",
    content:
      "Mapa dos domínios atuais registados na API ZION: Identity gere utilizadores, perfis, verificação e contexto de sessão; Organizations gere organizações, hierarquia, unidades, membros, famílias, transferências e pertenças; Governance cobre conselhos, comissões, reuniões, agendas, propostas, votações, eleições, quórum, atas e decisões; Spiritual reúne Bíblia, oração, devoção, ministério, crescimento espiritual e assistência espiritual; RESA cobre perfis sociais, relações, conteúdo, feed, descoberta, comunidades, media, transmissões, mensagens e moderação; Finance cobre estruturas e operações financeiras próprias; HR/Payroll cobre recursos humanos e processamento salarial; Platform e Platform Admin suportam capacidades transversais e administração da plataforma; Notifications gere notificações; Media gere autorização e metadados de media; Translation suporta localização e tradução; Audit regista ações críticas; Users suporta operações de utilizador; AI integra a inteligência artificial. Os módulos são domínios distintos e as operações sensíveis devem usar os serviços e permissões do domínio responsável. Esta lista descreve a estrutura de código registada, não garante que cada fluxo esteja totalmente operacional.",
    references: [],
    type: "platform",
    keywords: ["modulos", "modulo", "areas", "funcao", "funcoes", "responsabilidades", "identity", "identidade", "organizations", "organizacoes", "governance", "governacao", "spiritual", "espiritual", "finance", "financas", "hr", "payroll", "recursos humanos", "salarios", "resa", "platform", "plataforma", "audit", "auditoria", "notifications", "notificacoes", "media", "translation", "traducao", "users", "utilizadores", "ai", "inteligencia artificial"],
  },
  {
    id: "zion-resa-access-boundaries",
    title: "Diferença entre ZION institucional e RESA comunitário",
    content:
      "ZION institucional e RESA comunitário estão ligados, mas não são a mesma área de acesso. Uma pessoa pode participar no RESA sem possuir pertença institucional a uma igreja ou acesso administrativo ao ZION. O RESA reutiliza a identidade e os perfis quando apropriado, mas as permissões institucionais continuam dependentes das organizações, pertenças ativas, funções e permissões verificadas no servidor. A IA não deve assumir que todo utilizador do RESA é administrador ou membro de uma organização. Não deve revelar registos institucionais, dados privados de membros, finanças, discipulado privado ou informação de outra organização sem autorização explícita e validada.",
    references: [],
    type: "platform",
    keywords: ["diferenca", "z ion", "zion", "resa", "membro", "membros", "publico", "participacao", "conta", "acesso", "administrador", "admin", "permissao", "organizacao", "igreja", "privacidade", "dados privados", "isolamento", "tenant"],
  },
  {
    id: "bible-sabbath",
    title: "O sábado na Bíblia",
    content:
      "Na leitura Adventista do Sétimo Dia, o sábado é o sétimo dia da semana, separado por Deus na criação como dia de descanso e bênção (Génesis 2:2-3). O quarto mandamento convida a lembrar e guardar o sábado (Êxodo 20:8-11). Jesus afirmou que o sábado foi feito para benefício da humanidade e declarou ser Senhor do sábado (Marcos 2:27-28); Lucas 4:16 também regista o seu costume de participar no culto ao sábado. Os cristãos têm diferentes interpretações sobre a observância do sábado; esta resposta descreve a compreensão Adventista e recomenda a leitura do contexto completo de cada passagem.",
    references: ["Génesis 2:2-3", "Êxodo 20:8-11", "Marcos 2:27-28", "Lucas 4:16"],
    type: "doctrine",
    keywords: ["sábado", "sabado", "sétimo dia", "setimo dia", "descanso", "quarto mandamento", "dia santo", "dia de repouso", "guardar o sábado", "lei de deus", "sabath", "sabbath"],
  },
  {
    id: "bible-prayer",
    title: "Oração",
    content:
      "A oração é uma comunicação pessoal com Deus, que pode incluir louvor, gratidão, confissão, pedidos e intercessão. Jesus ensinou os seus discípulos a orar e apresentou um modelo de oração em Mateus 6:9-13.",
    references: ["Mateus 6:9-13", "Filipenses 4:6-7"],
    type: "spiritual",
    keywords: ["oração", "orar", "ore", "falar com deus", "intercessão", "interceder", "pedido de oração"],
  },
  {
    id: "bible-hope",
    title: "Esperança e confiança em Deus",
    content:
      "A Bíblia convida as pessoas a confiar em Deus mesmo em períodos de incerteza. Salmo 46 apresenta Deus como refúgio e fortaleza, e Romanos 15:13 expressa uma oração para que Deus encha o coração de esperança.",
    references: ["Salmo 46:1", "Romanos 15:13"],
    type: "spiritual",
    keywords: ["esperança", "medo", "ansiedade", "confiança", "consolo", "dificuldade", "fé"],
  },
];

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9:\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const stopWords = new Set([
  "a", "o", "as", "os", "de", "da", "do", "das", "dos", "na", "no", "nas", "nos",
  "e", "ou", "que", "sobre", "para", "por", "com", "um", "uma", "eu", "gostava",
  "gostaria", "quero", "pode", "podes", "dizer", "saber", "diz", "fala", "biblia",
  "segundo", "existe", "qual", "quais", "como", "porque", "me", "nao", "ser",
]);

export function searchKnowledge(query: string): KnowledgeItem | undefined {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) return undefined;

  // A named Bible reference must match an explicitly stored reference.
  // Never answer a request for João 3:16 with another passage sharing "16".
  const hasBibleReference = /\b\d+\s*:\s*\d+\b/.test(normalizedQuery);
  if (hasBibleReference) {
    const matches = knowledgeBase.filter((item) =>
      item.references.some((entry) => normalizedQuery.includes(normalize(entry))),
    );
    return matches.length === 1 ? matches[0] : undefined;
  }

  // Local fallback is deliberately conservative. Generic overlaps such as
  // "fé", "igreja", "vida" or "Deus" are not sufficient to answer a question.
  const preciseTerms = new Set([
    "sabado", "oracao", "arquitetura", "supabase", "postgresql", "nestjs",
    "nextjs", "discipulado", "devocional", "esperanca", "sabbath",
  ]);
  const queryTokens = normalizedQuery.split(" ").filter((token) => token.length > 2);
  const ranked = knowledgeBase.map((item) => {
    const title = normalize(item.title);
    const keywordPhrases = (item.keywords ?? []).map(normalize);
    let score = 0;

    if (title.length > 4 && normalizedQuery.includes(title)) score += 12;
    for (const keyword of keywordPhrases) {
      if (!keyword) continue;
      const isPreciseSingleTerm = !keyword.includes(" ") && preciseTerms.has(keyword);
      const isSpecificPhrase = keyword.includes(" ") && normalizedQuery.includes(keyword);
      if (isPreciseSingleTerm && queryTokens.includes(keyword)) score += 8;
      else if (isSpecificPhrase) score += 8;
    }

    if (item.id === "bible-sabbath" && /\b(sabado|setimo dia|quarto mandamento)\b/.test(normalizedQuery)) score += 8;
    return { item, score };
  }).filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);

  // Equal top scores mean the question overlaps multiple topics. Do not guess.
  if (!ranked.length || (ranked[1] && ranked[1].score === ranked[0].score)) return undefined;
  return ranked[0].score >= 8 ? ranked[0].item : undefined;
}
