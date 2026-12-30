import {
  Body,
  Controller,
  ForbiddenException,
  Headers,
  Post,
  UnauthorizedException,
  BadRequestException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { IdentityService } from "../identity/application/identity.service";
import { SupabaseRestClient } from "../common/supabase/supabase-rest.client";
import { SpiritualAiService } from "./spiritual-ai.service";

interface ChatBody {
  organizationId?: string;
  prompt?: string;
  conversationId?: string;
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

    // Fail closed until a verified zero-cost inference provider is configured.
    // This prevents accidental calls to a metered fallback provider.
    if (process.env.AI_FREE_MODE !== "true" || process.env.AI_FREE_PROVIDER !== "cloudflare-workers-ai") {
      throw new ServiceUnavailableException("A IA está temporariamente indisponível enquanto o fornecedor gratuito não estiver configurado.");
    }

    return this.spiritualAi.enhance({
      userId: user.id,
      tenantId,
      roles,
      prompt: body.prompt.trim(),
      ...(body.conversationId ? { conversationId: body.conversationId } : {}),
    });
  }
}
