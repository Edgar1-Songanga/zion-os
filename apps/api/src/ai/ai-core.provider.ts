import { Injectable, Logger } from "@nestjs/common";
import { createHmac, randomUUID } from "node:crypto";
import type { AiProvider, AiRequest, AiResponse } from "./ai.orchestrator";

interface AiCoreGenerateResponse {
  requestId?: string;
  provider?: string;
  model?: string;
  text?: string;
}

function base64UrlJson(value: unknown): string {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

@Injectable()
export class AiCoreProvider implements AiProvider {
  private readonly logger = new Logger(AiCoreProvider.name);

  async generate(request: AiRequest): Promise<AiResponse> {
    const baseUrl = process.env.AI_CORE_BASE_URL?.trim();
    const apiKey = process.env.AI_CORE_API_KEY?.trim();
    const signingSecret = process.env.AI_CONTEXT_SIGNING_SECRET;
    const vercelBypass = process.env.AI_CORE_VERCEL_BYPASS?.trim();
    const tenantId = request.tenantId?.trim();
    const space = process.env.AI_CORE_SPACE?.trim() || "zion";
    const issuer = process.env.AI_CONTEXT_ISSUER?.trim() || "zion-api";
    const audience = process.env.AI_CONTEXT_AUDIENCE?.trim() || "ai-core";

    if (
      !baseUrl ||
      !apiKey ||
      !signingSecret ||
      (process.env.NODE_ENV === "production" && !vercelBypass)
    ) {
      throw new Error("AI Core is not configured. Set AI_CORE_BASE_URL, AI_CORE_API_KEY and AI_CONTEXT_SIGNING_SECRET.");
    }
    if (!tenantId) {
      throw new Error("A verified tenantId is required before calling AI Core.");
    }
    if (signingSecret.length < 32 || apiKey.length < 32) {
      throw new Error("AI Core credentials do not meet the minimum security length.");
    }

    let endpoint: URL;
    try {
      endpoint = new URL("/api/v1/ai/generate", baseUrl);
    } catch {
      throw new Error("AI_CORE_BASE_URL must be a valid absolute URL.");
    }
    if (process.env.NODE_ENV === "production" && endpoint.protocol !== "https:") {
      throw new Error("AI Core must be called over HTTPS in production.");
    }

    const now = Math.floor(Date.now() / 1000);
    const encodedPayload = base64UrlJson({
      space,
      tenantId,
      ...(request.userId ? { userId: request.userId } : {}),
      roles: request.roles ?? [],
      iat: now,
      exp: now + 240,
      iss: issuer,
      aud: audience,
      accessLevel: "STANDARD",
    });
    const signature = createHmac("sha256", signingSecret)
      .update(encodedPayload)
      .digest("base64url");
    const contextToken = encodedPayload + "." + signature;

    // Product-specific instructions belong in AI Core's system-instruction
    // channel, not in user-controlled input where they could be overridden.
    const input = [
      request.references?.length
        ? "REFERÊNCIAS FORNECIDAS PELA APLICAÇÃO (verificar e não inventar detalhes):\n" + request.references.join("\n")
        : "",
      "PEDIDO DO UTILIZADOR:\n" + request.prompt.trim(),
    ].filter(Boolean).join("\n\n");

    const correlationId = randomUUID();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          "x-ai-core-key": apiKey,
          "x-ai-context-token": contextToken,
          ...(vercelBypass ? { "x-vercel-protection-bypass": vercelBypass } : {}),
          "x-correlation-id": correlationId,
        },
        body: JSON.stringify({
          space,
          operation: "CHAT",
          input,
          ...(request.systemContext?.trim()
            ? { systemContext: request.systemContext.trim() }
            : {}),
          ...(request.conversationId ? { conversationId: request.conversationId } : {}),
          ...(request.userId ? { userId: request.userId } : {}),
          tenantId,
          roles: request.roles ?? [],
        }),
      });
      const raw = await response.text();
      let payload: AiCoreGenerateResponse | null = null;
      try { payload = raw ? JSON.parse(raw) as AiCoreGenerateResponse : null; } catch { payload = null; }

      if (!response.ok) {
        this.logger.error(JSON.stringify({
          event: "AI_CORE_UPSTREAM_HTTP_ERROR",
          correlationId,
          statusCode: response.status,
        }));
        throw new Error("AI Core request failed with HTTP " + response.status + ".");
      }
      if (!payload || typeof payload.text !== "string" || !payload.text.trim()) {
        throw new Error("AI Core returned an invalid or empty generation response.");
      }
      return {
        content: payload.text.trim(),
        references: [],
        provider: [payload.provider, payload.model].filter(Boolean).join("/") || "zion-ai-core",
      };
    } catch (error) {
      if (!(error instanceof Error && error.message.startsWith("AI Core request failed with HTTP "))) {
        this.logger.error(JSON.stringify({
          event: "AI_CORE_UPSTREAM_FAILURE",
          correlationId,
          failureType: controller.signal.aborted ? "timeout" : "network_or_response",
          errorName: error instanceof Error ? error.name : "UnknownError",
        }));
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }
}
