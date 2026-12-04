import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module';
import { SupabaseRestClient } from '../common/supabase/supabase-rest.client';
import { PlatformAdminController } from './platform-admin.controller';
import { PlatformAdminService } from './platform-admin.service';

@Module({
  imports: [IdentityModule],
  controllers: [PlatformAdminController],
  providers: [PlatformAdminService, SupabaseRestClient],
})
export class PlatformAdminModule {}
