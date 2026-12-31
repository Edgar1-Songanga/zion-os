import { BadRequestException, Inject, Injectable, Optional, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import type { DevotionEntry, DevotionProvider } from "./devotion.types";

export const DEVOTION_PROVIDER = Symbol("DEVOTION_PROVIDER");

@Injectable()
export class DevotionService {
  constructor(
    @Optional() @Inject(DEVOTION_PROVIDER)
    private readonly provider?: DevotionProvider,
  ) {}

  async complete(token: string, input: Omit<DevotionEntry, "id" | "completedAt">): Promise<DevotionEntry> {
    if (!token) throw new UnauthorizedException("Authentication is required.");

    const title = typeof input?.title === "string" ? input.title.trim() : "";
    const reflection = typeof input?.reflection === "string" ? input.reflection.trim() : "";
    const prayer = typeof input?.prayer === "string" ? input.prayer.trim() : "";
    const references = input?.scriptureReferences;

    if (!input?.userId || title.length < 2 || title.length > 200
      || reflection.length < 2 || reflection.length > 10000
      || prayer.length > 5000
      || !Array.isArray(references) || references.length < 1 || references.length > 30
      || references.some((reference) => typeof reference !== "string" || reference.trim().length > 120)) {
      throw new BadRequestException("Invalid devotion. Check the title, scripture references, reflection and prayer limits.");
    }

    const scriptureReferences = [...new Set(
      references.map((reference) => reference.trim()).filter(Boolean),
    )];

    if (!scriptureReferences.length) {
      throw new BadRequestException("A devotion requires at least one scripture reference.");
    }

    const entry: DevotionEntry = {
      ...input,
      id: crypto.randomUUID(),
      title,
      reflection,
      scriptureReferences,
      prayer: prayer || undefined,
      completedAt: new Date().toISOString(),
    };

    if (!this.provider) {
      throw new ServiceUnavailableException("Devotion persistence is not configured.");
    }

    return this.provider.save(token, entry);
  }

  async get(token: string, id: string): Promise<DevotionEntry | null> {
    if (!token) throw new UnauthorizedException("Authentication is required.");
    if (!id) throw new BadRequestException("Devotion id is required.");
    if (!this.provider) {
      throw new ServiceUnavailableException("Devotion persistence is not configured.");
    }
    return this.provider.getById(token, id);
  }

  async list(token: string, userId: string, limit = 50): Promise<DevotionEntry[]> {
    if (!token) throw new UnauthorizedException("Authentication is required.");
    if (!userId) throw new BadRequestException("User id is required.");
    if (!this.provider) {
      throw new ServiceUnavailableException("Devotion persistence is not configured.");
    }
    return this.provider.listForUser(token, userId, Math.min(Math.max(limit, 1), 100));
  }
}
