import { Controller, Get, Headers, Query, UnauthorizedException } from '@nestjs/common';
import { PlatformAdminService } from './platform-admin.service';

@Controller('v1/admin')
export class PlatformAdminController {
  constructor(private readonly admin: PlatformAdminService) {}

  private token(authorization?: string) {
    const match = authorization?.match(/^Bearer\s+(\S+)\s*$/i);
    if (!match?.[1]) throw new UnauthorizedException('A valid Bearer token is required');
    return match[1];
  }

  @Get('overview')
  overview(@Headers('authorization') authorization?: string) {
    return this.admin.overview(this.token(authorization));
  }

  @Get('users')
  users(@Headers('authorization') authorization: string | undefined, @Query('limit') limit?: string) {
    return this.admin.users(this.token(authorization), limit);
  }

  @Get('access-control')
  accessControl(@Headers('authorization') authorization?: string) {
    return this.admin.accessControl(this.token(authorization));
  }

  @Get('organizations')
  organizations(@Headers('authorization') authorization?: string) {
    return this.admin.organizations(this.token(authorization));
  }

  @Get('activity')
  activity(@Headers('authorization') authorization: string | undefined, @Query('limit') limit?: string) {
    return this.admin.activity(this.token(authorization), limit);
  }
}
