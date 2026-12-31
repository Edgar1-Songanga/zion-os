import { Module } from "@nestjs/common";
import { AuditModule } from "./audit/audit.module";
import { GovernanceModule } from "./governance/governance.module";
import { IdentityModule } from "./identity/identity.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { PlatformModule } from "./platform/platform.module";
import { PlatformAdminModule } from "./platform-admin/platform-admin.module";
import { ResaModule } from "./resa/resa.module";
import { SpiritualModule } from "./spiritual/spiritual.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { AiModule } from "./ai/ai.module";
import { MediaModule } from "./media/media.module";
import { HealthController } from "./platform/health.controller";
import { TranslationModule } from "./translation/translation.module";
import { HrPayrollModule } from "./hr-payroll/hr-payroll.module";
import { FinanceModule } from "./finance/finance.module";

@Module({
  imports: [
    PlatformAdminModule,
    PlatformModule,
    IdentityModule,
    SpiritualModule,
    ResaModule,
    NotificationsModule,
    AiModule,
    OrganizationsModule,
    GovernanceModule,
    AuditModule,
    MediaModule,
    TranslationModule,
    HrPayrollModule,
    FinanceModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
