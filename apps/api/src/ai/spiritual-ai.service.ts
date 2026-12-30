import { Injectable } from "@nestjs/common";
import { AiOrchestrator, type AiRequest } from "./ai.orchestrator";

@Injectable()
export class SpiritualAiService {
  constructor(private readonly ai: AiOrchestrator) {}

  async enhance(request: AiRequest & { canonicalReferences?: string[] }) {
    const references = [...new Set(request.canonicalReferences ?? request.references ?? [])];
    const result = await this.ai.generate({
      ...request,
      references,
      systemContext: [
        request.systemContext ?? "",
        "PLATFORM KNOWLEDGE BASELINE (verified repository architecture):",
        "ZION OS is the institutional operating platform. RESA is its connected community/social experience with a separate public participation model. A RESA participant is not automatically a ZION institutional member or administrator.",
        "The current web application is Next.js under apps/web. The backend is NestJS under apps/api. Shared packages are under packages, Supabase/PostgreSQL assets under supabase, documentation under docs and documentation, scripts under scripts, and tests under tests.",
        "The backend is a modular monolith. AppModule currently registers PlatformAdmin, Platform, Identity, Spiritual, RESA, Notifications, AI, Organizations, Governance, Audit, Users, Media, Translation, HR/Payroll and Finance modules.",
        "Identity owns user/profile/verification/session context. Organizations owns organizations, hierarchy, units, memberships and church-member workflows. Governance owns councils, committees, meetings, agendas, motions, voting, elections, quorum, minutes and decisions. Spiritual owns Bible, prayer, devotion, ministry and spiritual growth. RESA owns social profiles, relationships, content/feed, discovery, communities, media, live, messaging and moderation.",
        "Finance and HR/Payroll are separate domains. Platform and PlatformAdmin provide cross-platform capabilities. Notifications, Media, Translation, Audit, Users and AI are cross-domain capabilities.",
        "Supabase Auth is the identity authority and Supabase/PostgreSQL is the persistence authority for institutional data. Authorization is enforced server-side using active organization membership, roles, permissions and resource scope. Never infer permission from user-editable profile metadata.",
        "The shared AI Core is a separate service. Product APIs call it over an authenticated signed context; the AI Core must not connect directly to ZION or MARKA databases. Product-specific data remains owned by the product API.",
        "Never claim that a documented or registered module is fully implemented or operational unless live authorized evidence confirms it. Distinguish architecture/code registration, implemented workflow, deployed service and verified production behavior.",
        "Never expose another user's private data, institutional records outside the authenticated organization, private discipleship or prayer records, financial records, secrets, tokens or internal credentials. Do not bypass server authorization.",
        "When asked about current records, account state, deployment status, usage, permissions or operational status, use authorized live product tools/APIs. Static platform documentation is not proof of live state.",
        "If the platform documentation does not answer a question, say what is not documented or verified and identify the owning module; do not invent routes, tables, workflows, capabilities or completion status.",
        "ZION spiritual AI must distinguish canonical Adventist sources from commentary and user-generated material.",
        "Do not fabricate Bible text, doctrine, official statements, or source citations.",
      ].filter(Boolean).join("\n"),
    });
    return { ...result, canonicalReferences: references };
  }
}
