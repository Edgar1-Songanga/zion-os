import { AiOrchestrator, type AiProvider, type AiRequest } from "./ai.orchestrator";

describe("AiOrchestrator", () => {
  const makeProvider = (overrides: Partial<AiProvider> = {}) => ({
    generate: jest.fn(async (_request: AiRequest) => ({
      content: "Resposta fundamentada.",
      references: ["João 3:16", "Salmo 23:1"],
      provider: "test-provider",
    })),
    ...overrides,
  });

  it("rejects an empty prompt before calling the provider", async () => {
    const provider = makeProvider();
    const orchestrator = new AiOrchestrator(provider);

    await expect(orchestrator.generate({ prompt: "   " })).rejects.toThrow("AI prompt is required.");
    expect(provider.generate).not.toHaveBeenCalled();
  });

  it("rejects requests when no provider is registered", async () => {
    const orchestrator = new AiOrchestrator(undefined);

    await expect(orchestrator.generate({ prompt: "Explica João 3:16." })).rejects.toThrow(
      "AI provider is not registered.",
    );
  });

  it("trims the prompt before sending it to the provider", async () => {
    const provider = makeProvider();
    const orchestrator = new AiOrchestrator(provider);

    await orchestrator.generate({ prompt: "  Explica João 3:16.  " });

    expect(provider.generate).toHaveBeenCalledWith({ prompt: "Explica João 3:16." });
  });

  it("merges application references with provider references without duplicates", async () => {
    const provider = makeProvider();
    const orchestrator = new AiOrchestrator(provider);

    const result = await orchestrator.generate({
      prompt: "Explica João 3:16.",
      references: ["João 3:16", "Génesis 1:1"],
    });

    expect(result.references).toEqual(["João 3:16", "Génesis 1:1", "Salmo 23:1"]);
    expect(result.content).toBe("Resposta fundamentada.");
    expect(result.provider).toBe("test-provider");
  });
});
