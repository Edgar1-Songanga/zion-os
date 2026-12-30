import { SpiritualAiService } from "./spiritual-ai.service";
import { AiOrchestrator, type AiRequest } from "./ai.orchestrator";

describe("SpiritualAiService", () => {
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
