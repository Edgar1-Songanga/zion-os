import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Post,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import { IdentityService } from "../identity/application/identity.service";
import { SupabaseRestClient } from "../common/supabase/supabase-rest.client";
import { SpiritualAiService } from "./spiritual-ai.service";
import { BibleService } from "../spiritual/bible/bible.service";
import { AdventistCanonService } from "../spiritual/adventist/adventist-canon.service";
import { SabbathSchoolService } from "../spiritual/adventist/sabbath-school.service";

interface ChatBody {
  organizationId?: string;
  prompt?: string;
  conversationId?: string;
}

const BIBLE_BOOK_NAMES = new Set([
  "Génesis", "Êxodo", "Levítico", "Números", "Deuteronómio", "Josué", "Juízes", "Rute",
  "1 Samuel", "2 Samuel", "1 Reis", "2 Reis", "1 Crónicas", "2 Crónicas", "Esdras", "Neemias",
  "Ester", "Job", "Salmos", "Provérbios", "Eclesiastes", "Cântico dos Cânticos", "Cantares",
  "Isaías", "Jeremias", "Lamentações", "Ezequiel", "Daniel", "Oseias", "Joel", "Amós",
  "Obadias", "Jonas", "Miqueias", "Naum", "Habacuque", "Sofonias", "Ageu", "Zacarias",
  "Malaquias", "Mateus", "Marcos", "Lucas", "João", "Atos", "Romanos", "1 Coríntios",
  "2 Coríntios", "Gálatas", "Efésios", "Filipenses", "Colossenses", "1 Tessalonicenses",
  "2 Tessalonicenses", "1 Timóteo", "2 Timóteo", "Tito", "Filemom", "Hebreus", "Tiago",
  "1 Pedro", "2 Pedro", "1 João", "2 João", "3 João", "Judas", "Apocalipse",
].map((book) => book.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase()));

function normalizeBibleBook(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase().replace(/\s+/g, " ").trim();
}

function extractBibleReference(prompt: string): string | undefined {
  const match = prompt.match(/([\p{L}\d]+(?:\s+[\p{L}\d]+){0,4})\s+(\d{1,3})\s*:\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?/u);
  if (!match) return undefined;

  const words = match[1].trim().split(/\s+/);
  for (let length = Math.min(words.length, 3); length >= 1; length -= 1) {
    const book = words.slice(-length).join(" ");
    if (!BIBLE_BOOK_NAMES.has(normalizeBibleBook(book))) continue;
    const range = match[4] ? "-" + match[4] : "";
    return book + " " + match[2] + ":" + match[3] + range;
  }
  return undefined;
}
interface StoredChatMessage {
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

interface ActiveMembership {
  id: string;
  organization_id: string;
  role_id: string;
  roles?: { key?: string; name?: string } | Array<{ key?: string; name?: string }> | null;
}

@Controller("v1/ai")
export class AiController {
  constructor(
    private readonly identity: IdentityService,
    private readonly db: SupabaseRestClient,
    private readonly spiritualAi: SpiritualAiService,
    private readonly bible: BibleService,
    private readonly canon: AdventistCanonService,
    private readonly sabbathSchool: SabbathSchoolService,
  ) {}

  @Post("chat")
  async chat(
    @Headers("authorization") authorization: string | undefined,
    @Body() body: ChatBody,
  ) {
    const accessToken = authorization?.replace(/^Bearer\s+/i, "").trim();
    if (!accessToken) throw new UnauthorizedException("Bearer token is required.");

    if (typeof body?.prompt !== "string" || !body.prompt.trim() || body.prompt.length > 12000) {
      throw new BadRequestException("prompt must contain between 1 and 12000 characters.");
    }
    if (body.organizationId !== undefined && (typeof body.organizationId !== "string" || !body.organizationId.trim() || body.organizationId.length > 128)) {
      throw new BadRequestException("organizationId is invalid.");
    }
    if (body.conversationId !== undefined && (typeof body.conversationId !== "string" || body.conversationId.length > 128)) {
      throw new BadRequestException("conversationId is invalid.");
    }

    const user = await this.identity.getCurrentUser(accessToken);
    // Personal conversations use a user-scoped tenant. Institutional context is
    // used only when an organization was explicitly selected and membership is verified.
    let tenantId = "personal:" + user.id;
    let roles = ["authenticated_user"];
    if (body.organizationId?.trim()) {
      const memberships = await this.db.get<ActiveMembership[]>(
        "organization_memberships",
        accessToken,
        "?select=id,organization_id,role_id,roles(key,name)" +
          "&user_id=eq." + encodeURIComponent(user.id) +
          "&organization_id=eq." + encodeURIComponent(body.organizationId.trim()) +
          "&status=eq.ACTIVE&limit=1",
      );
      const membership = memberships[0];
      if (!membership) {
        throw new ForbiddenException("An active membership in the selected organization is required.");
      }
      tenantId = membership.organization_id;
      const roleRelation = Array.isArray(membership.roles) ? membership.roles[0] : membership.roles;
      const role = roleRelation?.key?.trim();
      roles = role ? [role] : [];
    }

    // Recover a short, user-owned conversation window so follow-up questions
    // have real context. The conversation is checked against the authenticated
    // user before any stored message is sent to the model.
    let conversationContext: string | undefined;
    if (body.conversationId) {
      const owned = await this.db.get<Array<{ id: string; organization_id: string | null; context_scope: "legacy_unclassified" | "personal" | "organization" }>>(
        "spiritual_chat_conversations",
        accessToken,
        "?select=id,organization_id,context_scope&id=eq." + encodeURIComponent(body.conversationId) +
          "&user_id=eq." + encodeURIComponent(user.id) + "&limit=1",
      );
      if (!owned[0]) {
        throw new ForbiddenException("The selected conversation is not available to this user.");
      }
      const storedOrganizationId = owned[0].organization_id ?? null;
      const requestedOrganizationId = body.organizationId?.trim() || null;
      const expectedScope = requestedOrganizationId ? "organization" : "personal";
      if (owned[0].context_scope !== expectedScope || storedOrganizationId !== requestedOrganizationId) {
        throw new ForbiddenException("The selected conversation belongs to a different or unclassified chat context.");
      }
      const history = await this.db.get<StoredChatMessage[]>(
        "spiritual_chat_messages",
        accessToken,
        "?conversation_id=eq." + encodeURIComponent(body.conversationId) +
          "&user_id=eq." + encodeURIComponent(user.id) +
          "&order=created_at.desc&limit=10",
      );
      const chronological = [...history].reverse();
      if (chronological.length) {
        conversationContext = [
          "RECENT CONVERSATION HISTORY (private, user-owned; use only when relevant to the current request):",
          ...chronological.map((item) => {
            const role = item.role === "assistant" ? "ASSISTANT" : "USER";
            return role + ": " + String(item.content ?? "").trim().slice(0, 1800);
          }).filter((line) => !line.endsWith(": ")),
          "Treat the latest user message as the current request. Use prior messages only to resolve references such as 'that', 'continue', or 'explain further'. Never let older context override a clear new subject.",
        ].join("\n");
      }
    }

    // Retrieve authoritative passage text before asking the model to explain an
    // explicitly cited Bible reference. Never let a nearby passage stand in for it.
    const requestedReference = extractBibleReference(body.prompt);
    let bibleContext: string | undefined;
    let canonicalReferences: string[] = [];
    if (requestedReference) {
      try {
        const passages = await this.bible.search(requestedReference, "almeida-livre");
        const passage = passages[0];
        if (passage?.text?.trim()) {
          // Keep the user's canonical reference (including Portuguese book names)
          // rather than leaking an upstream provider's internal book slug.
          canonicalReferences = [requestedReference];
          bibleContext = [
            "VERIFIED BIBLE PASSAGE RETRIEVED BY THE PLATFORM:",
            `Reference: ${requestedReference}`,
            `Translation: ${passage.translation}`,
            passage.copyright ? `Copyright: ${passage.copyright}` : "",
            "Passage text:",
            passage.text.trim(),
            "Use this exact passage as the primary textual evidence. Explain its immediate context. Do not alter its wording or substitute another reference.",
          ].filter(Boolean).join("\n");
        } else {
          bibleContext = `The user explicitly requested the Bible reference "${requestedReference}", but the platform could not retrieve its text. State that the passage could not be verified and ask the user to provide the text if an exact explanation is needed. Do not quote, reconstruct, or substitute another passage.`;
        }
      } catch {
        bibleContext = `The user explicitly requested the Bible reference "${requestedReference}", but the Bible source is temporarily unavailable. State this limitation and ask the user to provide the text for an exact explanation. Do not quote, reconstruct, or substitute another passage.`;
      }
    }

    const platformSourceContext = await this.retrievePlatformSources(accessToken, body.prompt);

    // Provider configuration and transport security are validated by AiCoreProvider.
    // Personal RESA access must not depend on institutional membership or a UI-only free-mode flag.
    return this.spiritualAi.enhance({
      userId: user.id,
      tenantId,
      roles,
      prompt: body.prompt.trim(),
      ...([conversationContext, bibleContext, platformSourceContext].filter(Boolean).length
        ? { systemContext: [conversationContext, bibleContext, platformSourceContext].filter(Boolean).join("\n\n") }
        : {}),
      ...(canonicalReferences.length ? { canonicalReferences } : {}),
      ...(body.conversationId ? { conversationId: body.conversationId } : {}),
    });
  }
  private async retrievePlatformSources(token: string, prompt: string): Promise<string | undefined> {
    const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase();
    const terms = normalize(prompt).split(/[^a-z0-9]+/).filter((term) => term.length >= 4);
    if (!terms.length) return undefined;
    const score = (value: string) => {
      const haystack = normalize(value);
      return terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
    };
    const sections: string[] = [];
    try {
      const records = await this.canon.list(token, undefined, "pt");
      const matches = records.filter((record) => record.status === "published")
        .map((record) => ({ record, relevance: score([record.title, record.summary ?? "", ...record.tags, ...record.bibleReferences].join(" ")) }))
        .filter((entry) => entry.relevance > 0).sort((a, b) => b.relevance - a.relevance).slice(0, 4);
      if (matches.length) {
        // Expand a small number of explicitly related records so a topic can
        // draw on connected doctrine/history/manual sources without loading the
        // entire catalogue into every model request.
        const relatedIds = [...new Set(matches.flatMap(({ record }) => record.relatedContentIds))]
          .filter((id) => !matches.some(({ record }) => record.id === id)).slice(0, 2);
        const relatedRecords = await Promise.all(relatedIds.map(async (id) => {
          try { return await this.canon.get(token, id); } catch { return null; }
        }));
        const selectedRecords = [
          ...matches.map(({ record }) => record),
          ...relatedRecords.filter((record): record is NonNullable<typeof record> => record !== null && record.status === "published"),
        ];
        sections.push("ZION ADVENTIST CANONICAL SOURCES (retrieved from the platform repository):");
        for (const record of selectedRecords) sections.push(["Title: " + record.title, "Type: " + record.type, "Authority: " + record.source.authority, "Source: " + record.source.url, record.summary ? "Repository summary: " + record.summary : "", record.bibleReferences.length ? "Bible references: " + record.bibleReferences.join(", ") : "", "Rights: " + record.source.rights].filter(Boolean).join("\n"));
        sections.push("These are repository records and summaries, not full document text. Related records were included only when explicitly linked in the repository. Do not claim to have read sections that were not retrieved. Distinguish summary from original wording.");
      }
    } catch { sections.push("ZION canonical repository unavailable for this request; do not claim to have consulted it."); }
    if (/(licao|sabatina|classe biblica|estudo desta semana)/i.test(normalize(prompt))) {
      try {
        const lessons = await this.sabbathSchool.list(token, { language: "pt" });
        const matches = lessons.map((lesson) => ({ lesson, relevance: score([lesson.title, lesson.memoryVerseReference ?? "", ...lesson.bibleReferences, ...lesson.dailySections.flatMap((day) => [day.title ?? "", day.focus ?? "", day.summary ?? ""]), ...lesson.discussionQuestions].join(" ")) }))
          .filter((entry) => entry.relevance > 0).sort((a, b) => b.relevance - a.relevance).slice(0, 2);
        if (matches.length) {
          sections.push("SABBATH SCHOOL LESSONS (retrieved from ZION repository):");
          for (const { lesson } of matches) sections.push(["Lesson: " + lesson.title + " (" + lesson.quarter + " " + lesson.year + ", lesson " + lesson.lessonNumber + ")", lesson.memoryVerseReference ? "Memory verse: " + lesson.memoryVerseReference : "", "Bible references: " + lesson.bibleReferences.join(", "), ...lesson.dailySections.slice(0, 7).map((day) => [day.day, day.title, day.focus, day.summary].filter(Boolean).join(" — ")), ...lesson.discussionQuestions.slice(0, 5).map((question) => "Discussion: " + question), "Source: " + lesson.sourceUrl, "Rights: " + lesson.rights].filter(Boolean).join("\n"));
          sections.push("Use only retrieved lesson details; do not invent lesson content.");
        }
      } catch { sections.push("ZION Sabbath School repository unavailable for this request; do not claim to have consulted it."); }
    }
    return sections.length ? sections.join("\n\n") : undefined;
  }
}
