import { SpiritualAiService, routeSpiritualRequest } from "./spiritual-ai.service";
import { AiOrchestrator, type AiRequest } from "./ai.orchestrator";

describe("SpiritualAiService", () => {
  it("answers current-date questions from the server clock without calling the language model", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2027-01-01T12:00:00.000Z"));
    try {
      const ai = makeAi();
      const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
      const result = await service.enhance({ prompt: "Que dia é hoje e de que ano?" });
      expect(result.content).toContain("1 de janeiro de 2027");
      expect(result.content).toContain("Africa/Luanda");
      expect(result.provider).toBe("zion-runtime-clock");
      expect(ai.generate).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it("admits and corrects a stale date answer when the user asks for its source", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2027-01-01T12:00:00.000Z"));
    try {
      const ai = makeAi();
      const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
      const result = await service.enhance({
        prompt: "Onde foste tirar essa informação?",
        systemContext: "RECENT CONVERSATION HISTORY:\\nUSER: Que dia é hoje?\\nASSISTANT: Hoje é dia 22 de maio de 2024.",
      });
      expect(result.content).toContain("A resposta anterior estava incorrecta");
      expect(result.content).toContain("1 de janeiro de 2027");
      expect(result.content).toContain("não foi obtida numa fonte fiável");
      expect(ai.generate).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
  it("supplies authoritative Angola runtime date context to non-date AI requests", async () => {
    jest.useFakeTimers().setSystemTime(new Date("2027-01-01T12:00:00.000Z"));
    try {
      const ai = makeAi();
      const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
      await service.enhance({ prompt: "Explica a esperança cristã." });
      const context = ai.generate.mock.calls[0][0].systemContext;
      expect(context).toContain("Current local date in Angola (Africa/Luanda): sexta-feira, 1 de janeiro de 2027");
      expect(context).toContain("Never guess from model training data");
    } finally {
      jest.useRealTimers();
    }
  });
  const makeAi = () => ({
    generate: jest.fn(async (_request: AiRequest) => ({
      content: "João 3:16 apresenta o amor de Deus.",
      references: ["João 3:16", "Mateus 5:1"],
      provider: "test-provider",
    })),
  });

  it("preserves canonical references and removes duplicates", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    const result = await service.enhance({
      prompt: "Explica João 3:16.",
      canonicalReferences: ["João 3:16", "João 3:16", "Romanos 5:8"],
    });

    expect(result.canonicalReferences).toEqual(["João 3:16", "Romanos 5:8"]);
    expect(result.references).toEqual(["João 3:16", "Romanos 5:8"]);
    expect(ai.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: "Explica João 3:16.",
        references: ["João 3:16", "Romanos 5:8"],
      }),
    );
  });

  it("adds platform authorization and evidence boundaries to provider context", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({ prompt: "Quem pode usar o RESA?" });

    const request = ai.generate.mock.calls[0][0];
    expect(request.systemContext).toContain("Authorization is enforced server-side");
    expect(request.systemContext).toContain("Never expose another user's private data");
    expect(request.systemContext).toContain("Never fabricate citations");
    expect(request.systemContext).toContain("Answer the exact question the user asked");
  });

  it("routes exact Bible references separately from general biblical questions", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Explica João 3:16 no seu contexto." });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: exact_scripture");
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("Explain the exact requested reference first");
  });

  it("routes emotional and relationship questions without reducing them to doctrine", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Sinto-me sozinho e sem esperança." });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: emotional_support");
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("Never shame the user");
    await service.enhance({ prompt: "Como posso resolver um conflito no meu casamento?" });
    expect(ai.generate.mock.calls[1][0].systemContext).toContain("REQUEST ROUTING: relationships_and_family");
  });

  it("routes short follow-up questions using existing conversation context", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({
      prompt: "E na prática, como aplico isso?",
      systemContext: "RECENT CONVERSATION HISTORY:\\nUSER: Como viver a fé no trabalho?",
    });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: conversational_follow_up");
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("Resolve the user's short follow-up");
  });

  it("does not force a biblical framing on unrelated general questions", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Como funciona a fotossíntese?" });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: general_question");
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("Do not force a spiritual frame onto unrelated technical or everyday questions.");
  });

  it("routes questions about God's existence and human suffering through the Bible and Adventist theology", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({ prompt: "Deus existe, se sim porquê as pessoas sofrem?" });

    const context = ai.generate.mock.calls[0][0].systemContext;
    expect(context).toContain("REQUEST ROUTING: theodicy");
    expect(context).toContain("THEODICY AND EXISTENCE OF GOD ROUTE");
    expect(context).toContain("the Bible is the primary authority");
    expect(context).toContain("Seventh-day Adventist Church");
    expect(context).toContain("never minimize grief or blame victims");
  });

  it("resolves short theological follow-ups from recent conversation history", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({
      prompt: "Então queres dizer que não existe?",
      systemContext: "RECENT CONVERSATION HISTORY:\\nUSER: Deus existe, se sim porquê as pessoas sofrem?\\nASSISTANT: A Bíblia apresenta Deus como real e amoroso.",
    });

    const context = ai.generate.mock.calls[0][0].systemContext;
    expect(context).toContain("REQUEST ROUTING: conversational_follow_up");
    expect(context).toContain("CONTEXTUAL FOLLOW-UP RESOLUTION");
  });

  it("requires a consistent gender-neutral ALPHA voice in Portuguese", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({ prompt: "Gostei de ti." });

    const context = ai.generate.mock.calls[0][0].systemContext;
    expect(context).toContain("VOICE AND SELF-REFERENCE");
    expect(context).toContain("gender-neutral Portuguese");
    expect(context).toContain("Agradeço o comentário");
  });

  it("routes Adventist belief questions to a distinct doctrine policy", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Quais são as crenças fundamentais dos adventistas?" });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: adventist_doctrine");
  });

  it("routes spiritual weakness to Bible-grounded encouragement", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Estou espiritualmente fraco e sem forças." });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: spiritual_encouragement");
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("one or two genuinely relevant Bible passages");
  });

  it("routes hymn, sermon, church administration and transfer guidance", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);
    await service.enhance({ prompt: "Sugere um hino sobre esperança." });
    expect(ai.generate.mock.calls[0][0].systemContext).toContain("REQUEST ROUTING: hymn_recommendation");
    await service.enhance({ prompt: "Ajuda-me a preparar um sermão com homilética e Espírito de Profecia." });
    expect(ai.generate.mock.calls[1][0].systemContext).toContain("REQUEST ROUTING: sermon_preparation");
    await service.enhance({ prompt: "Como preparar a pré-ata da comissão da igreja?" });
    expect(ai.generate.mock.calls[2][0].systemContext).toContain("REQUEST ROUTING: church_administration");
    await service.enhance({ prompt: "Como preparar um pedido de transferência de membro?" });
    expect(ai.generate.mock.calls[3][0].systemContext).toContain("REQUEST ROUTING: member_transfer");
  });

  it("defines ALPHA as a transparent AI guide with consent-led discipleship and privacy boundaries", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({ prompt: "Quero começar um plano de estudo bíblico." });

    const context = ai.generate.mock.calls[0][0].systemContext;
    expect(context).toContain("You are ALPHA, the ZION Spiritual Guide");
    expect(context).toContain("not a human, ordained pastor, prophet or divine messenger");
    expect(context).toContain("Ask permission before starting a structured discipleship plan");
    expect(context).toContain("Do not disclose, summarize or forward a user's private conversation");
  });

  it("preserves caller context while appending the platform baseline", async () => {
    const ai = makeAi();
    const service = new SpiritualAiService(ai as unknown as AiOrchestrator);

    await service.enhance({
      prompt: "Pergunta de teste",
      systemContext: "Contexto autorizado do produto.",
    });

    expect(ai.generate).toHaveBeenCalledWith(
      expect.objectContaining({
        systemContext: expect.stringContaining("Contexto autorizado do produto."),
      }),
    );
  });
});
