import { ForbiddenException } from "@nestjs/common";
import { AiController } from "./ai.controller";
import { AdventistCanonService } from "../spiritual/adventist/adventist-canon.service";
import { SabbathSchoolService } from "../spiritual/adventist/sabbath-school.service";

describe("AiController.chat", () => {
  const identity = { getCurrentUser: jest.fn() };
  const db = { get: jest.fn() };
  const spiritualAi = { enhance: jest.fn() };
  const bible = { search: jest.fn() };
  const canon = { list: jest.fn(), get: jest.fn() };
  const sabbathSchool = { list: jest.fn() };
  let controller: AiController;

  beforeEach(() => {
    process.env.AI_FREE_MODE = "true";
    process.env.AI_FREE_PROVIDER = "cloudflare-workers-ai";
    jest.clearAllMocks();
    controller = new AiController(identity as any, db as any, spiritualAi as any, bible as any, canon as any, sabbathSchool as any);
    identity.getCurrentUser.mockResolvedValue({ id: "user-1", email: "member@example.test" });
    db.get.mockResolvedValue([{ id: "membership-1", organization_id: "church-1", role_id: "role-1", roles: { key: "member", name: "Member" } }]);
    spiritualAi.enhance.mockResolvedValue({ content: "Resposta", references: [], provider: "test" });
    bible.search.mockResolvedValue([]);
    canon.list.mockResolvedValue([]);
    canon.get.mockResolvedValue(null);
    sabbathSchool.list.mockResolvedValue([]);
  });

  it("retrieves published Portuguese Adventist canonical sources from the platform and forwards them to the AI", async () => {
    canon.list.mockResolvedValue([{ id: "belief-1", type: "fundamental_belief", title: "A Bíblia", summary: "A Bíblia é a norma de fé.", status: "published", language: "pt", source: { id: "gc", title: "Igreja Adventista", url: "https://www.adventist.org/beliefs/", authority: "general_conference", language: "pt", rights: "public_reference" }, bibleReferences: ["2 Timóteo 3:16"], tags: ["bíblia", "escrituras"], relatedContentIds: [] }]);
    await controller.chat("Bearer valid-token", { prompt: "Explica a Bíblia e as Escrituras." });
    expect(canon.list).toHaveBeenCalledWith("valid-token", undefined, "pt");
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({ systemContext: expect.stringContaining("ZION ADVENTIST CANONICAL SOURCES") }));
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({ systemContext: expect.stringContaining("A Bíblia é a norma de fé.") }));
  });

  it("retrieves relevant Sabbath School lessons from the platform when the user asks about the lesson", async () => {
    sabbathSchool.list.mockResolvedValue([{ id: "lesson-1", quarter: "Q4", year: 2026, lessonNumber: 4, title: "A esperança em Cristo", language: "pt", memoryVerseReference: "Romanos 15:13", bibleReferences: ["Romanos 15:13"], dailySections: [{ day: "Domingo", title: "Esperança", summary: "Esperança em Cristo." }], discussionQuestions: ["Como cultivar esperança?"], sourceUrl: "https://example.org/lesson", rights: "public_reference" }]);
    await controller.chat("Bearer valid-token", { prompt: "Ajuda-me a compreender a lição da Escola Sabatina sobre esperança." });
    expect(sabbathSchool.list).toHaveBeenCalledWith("valid-token", { language: "pt" });
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({ systemContext: expect.stringContaining("SABBATH SCHOOL LESSONS") }));
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({ systemContext: expect.stringContaining("A esperança em Cristo") }));
  });

  it("continues safely when the platform canonical source repository is unavailable", async () => {
    canon.list.mockRejectedValue(new Error("source repository unavailable"));
    await controller.chat("Bearer valid-token", { prompt: "Explica as crenças fundamentais da Igreja." });
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({ systemContext: expect.stringContaining("ZION canonical repository unavailable") }));
  });

  it("validates active membership before forwarding a prompt", async () => {
    const result = await controller.chat("Bearer valid-token", { organizationId: "church-1", prompt: "Explique João 3:16" });
    expect(identity.getCurrentUser).toHaveBeenCalledWith("valid-token");
    expect(db.get).toHaveBeenCalledWith("organization_memberships", "valid-token", expect.stringContaining("user_id=eq.user-1"));
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-1", tenantId: "church-1", roles: ["member"], prompt: "Explique João 3:16",
    }));
    expect(result.content).toBe("Resposta");
  });

  it("allows authenticated personal chat without institutional membership", async () => {
    const result = await controller.chat("Bearer valid-token", { prompt: "Oi?" });
    expect(identity.getCurrentUser).toHaveBeenCalledWith("valid-token");
    expect(db.get).not.toHaveBeenCalled();
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      userId: "user-1", tenantId: "personal:user-1", roles: ["authenticated_user"], prompt: "Oi?",
    }));
    expect(result.content).toBe("Resposta");
  });

  it("does not call the model when the user is not an active member of a selected organization", async () => {
    db.get.mockResolvedValue([]);
    await expect(controller.chat("Bearer valid-token", { organizationId: "church-2", prompt: "Olá" }))
      .rejects.toBeInstanceOf(ForbiddenException);
    expect(spiritualAi.enhance).not.toHaveBeenCalled();
  });

  it("requires authentication and a non-empty prompt", async () => {
    await expect(controller.chat(undefined, { organizationId: "church-1", prompt: "Olá" })).rejects.toThrow("Bearer token");
    await expect(controller.chat("Bearer valid-token", { organizationId: "church-1", prompt: " " })).rejects.toThrow("prompt");
  });

  it("loads only the authenticated user's recent conversation history for contextual follow-ups", async () => {
    db.get
      .mockResolvedValueOnce([{ id: "conversation-1", organization_id: null, context_scope: "personal" }])
      .mockResolvedValueOnce([
        { role: "assistant", content: "Estávamos a analisar João 3:16.", created_at: "2026-12-30T10:01:00Z" },
        { role: "user", content: "Explica melhor o significado de amor.", created_at: "2026-12-30T10:02:00Z" },
      ]);

    await controller.chat("Bearer valid-token", {
      conversationId: "conversation-1",
      prompt: "E como se aplica hoje?",
    });

    expect(db.get).toHaveBeenNthCalledWith(
      1,
      "spiritual_chat_conversations",
      "valid-token",
      expect.stringContaining("user_id=eq.user-1"),
    );
    expect(db.get).toHaveBeenNthCalledWith(
      2,
      "spiritual_chat_messages",
      "valid-token",
      expect.stringContaining("conversation_id=eq.conversation-1"),
    );
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      conversationId: "conversation-1",
      prompt: "E como se aplica hoje?",
      systemContext: expect.stringContaining("Estávamos a analisar João 3:16."),
    }));
  });

  it("rejects a conversation when its persisted organization scope differs from the selected context", async () => {
    db.get.mockResolvedValueOnce([{ id: "conversation-1", organization_id: "church-1", context_scope: "organization" }]);

    await expect(controller.chat("Bearer valid-token", {
      conversationId: "conversation-1",
      prompt: "Continua.",
    })).rejects.toBeInstanceOf(ForbiddenException);

    expect(db.get).toHaveBeenCalledTimes(1);
    expect(spiritualAi.enhance).not.toHaveBeenCalled();
  });

  it("rejects a personal conversation when a different organization context is selected", async () => {
    db.get
      .mockResolvedValueOnce([{ id: "membership-1" }])
      .mockResolvedValueOnce([{ id: "conversation-1", organization_id: null, context_scope: "personal" }]);

    await expect(controller.chat("Bearer valid-token", {
      organizationId: "church-1",
      conversationId: "conversation-1",
      prompt: "Continua.",
    })).rejects.toBeInstanceOf(ForbiddenException);

    expect(db.get).toHaveBeenCalledTimes(2);
    expect(spiritualAi.enhance).not.toHaveBeenCalled();
  });

  it("rejects a conversation that is not owned by the authenticated user", async () => {
    db.get.mockResolvedValueOnce([]);

    await expect(controller.chat("Bearer valid-token", {
      conversationId: "someone-elses-conversation",
      prompt: "Continua.",
    })).rejects.toBeInstanceOf(ForbiddenException);

    expect(spiritualAi.enhance).not.toHaveBeenCalled();
    expect(db.get).toHaveBeenCalledTimes(1);
  });

  it("retrieves the exact requested Bible passage and forwards it as grounded context", async () => {
    bible.search.mockResolvedValue([{
      reference: { book: "João", chapter: 3, verseStart: 16 },
      text: "Porque Deus amou o mundo de tal maneira...",
      translation: "almeida-livre",
      relevance: 1,
    }]);

    await controller.chat("Bearer valid-token", { prompt: "Explica João 3:16 no seu contexto." });

    expect(bible.search).toHaveBeenCalledWith("João 3:16", "almeida-livre");
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      canonicalReferences: ["João 3:16"],
      systemContext: expect.stringContaining("Porque Deus amou o mundo de tal maneira..."),
    }));
  });

  it("instructs the model not to substitute another passage when the exact reference is unavailable", async () => {
    bible.search.mockResolvedValue([]);

    await controller.chat("Bearer valid-token", { prompt: "Explica João 3:16." });

    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      systemContext: expect.stringContaining("Do not quote, reconstruct, or substitute another passage."),
    }));
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.not.objectContaining({
      canonicalReferences: expect.any(Array),
    }));
  });

  it("does not perform Bible retrieval for ordinary greetings or general questions", async () => {
    await controller.chat("Bearer valid-token", { prompt: "Bom dia, como estás?" });

    expect(bible.search).not.toHaveBeenCalled();
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.not.objectContaining({
      systemContext: expect.any(String),
    }));
  });

  it("continues personal chat safely if the Bible source is temporarily unavailable", async () => {
    bible.search.mockRejectedValue(new Error("Bible provider unavailable"));

    await controller.chat("Bearer valid-token", { prompt: "Ajuda-me a compreender João 3:16." });

    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      systemContext: expect.stringContaining("Bible source is temporarily unavailable"),
    }));
  });


  it("recognizes multiword Bible book names and verse ranges", async () => {
    bible.search.mockResolvedValue([{
      reference: { book: "1 Corinthians", chapter: 13, verseStart: 4, verseEnd: 7 },
      text: "O amor é paciente...",
      translation: "almeida-livre",
      relevance: 1,
    }]);

    await controller.chat("Bearer valid-token", { prompt: "Explica 1 Coríntios 13:4-7." });

    expect(bible.search).toHaveBeenCalledWith("1 Coríntios 13:4-7", "almeida-livre");
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      canonicalReferences: ["1 Coríntios 13:4-7"],
    }));
  });

  it("expands a small set of explicitly related published Adventist sources", async () => {
    canon.list.mockResolvedValue([{
      id: "belief-1", type: "fundamental_belief", title: "A Bíblia",
      summary: "A Bíblia é a norma de fé.", status: "published",
      source: { id: "gc", title: "Igreja Adventista", url: "https://www.adventist.org/beliefs/", authority: "general_conference", language: "pt", rights: "public_reference" },
      bibleReferences: ["2 Timóteo 3:16"], tags: ["bíblia", "escrituras"],
      relatedContentIds: ["statement-1", "archived-1"],
    }]);
    canon.get.mockImplementation(async (_token: string, id: string) => id === "statement-1" ? ({
      id: "statement-1", type: "official_statement", title: "Autoridade das Escrituras",
      summary: "Declaração oficial relacionada.", status: "published",
      source: { id: "gc", title: "Igreja Adventista", url: "https://gc.adventist.org/", authority: "general_conference", language: "pt", rights: "public_reference" },
      bibleReferences: [], tags: ["escrituras"], relatedContentIds: [],
    }) : ({
      id: "archived-1", type: "official_statement", title: "Registo arquivado",
      summary: "Não deve ser usado.", status: "archived",
      source: { id: "gc", title: "Igreja Adventista", url: "https://gc.adventist.org/", authority: "general_conference", language: "pt", rights: "public_reference" },
      bibleReferences: [], tags: [], relatedContentIds: [],
    }));
    await controller.chat("Bearer valid-token", { prompt: "Explica a Bíblia e as Escrituras." });
    expect(canon.get).toHaveBeenCalledWith("valid-token", "statement-1");
    expect(canon.get).toHaveBeenCalledWith("valid-token", "archived-1");
    expect(spiritualAi.enhance).toHaveBeenCalledWith(expect.objectContaining({
      systemContext: expect.stringContaining("Autoridade das Escrituras"),
    }));
    const context = spiritualAi.enhance.mock.calls[0][0].systemContext;
    expect(context).not.toContain("Registo arquivado");
  });

});
