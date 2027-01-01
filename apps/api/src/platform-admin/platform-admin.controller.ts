import { BadRequestException, Body, Controller, Get, Headers, Param, Patch, Post, Query, UnauthorizedException } from '@nestjs/common';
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
  users(
    @Headers('authorization') authorization: string | undefined,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('search') search?: string,
  ) {
    return this.admin.users(this.token(authorization), limit, offset, search);
  }

  @Patch('users/:userId/account-status')
  setAccountStatus(
    @Headers('authorization') authorization: string | undefined,
    @Param('userId') userId: string,
    @Body() body: { status?: unknown; reason?: unknown; suspended_until?: unknown },
  ) {
    return this.admin.setAccountStatus(this.token(authorization), userId, body);
  }

  @Get('access-control')
  accessControl(@Headers('authorization') authorization?: string) {
    return this.admin.accessControl(this.token(authorization));
  }

  @Post('access-control/permission')
  setRolePermission(
    @Headers('authorization') authorization: string | undefined,
    @Body() body: { role_id?: unknown; permission_id?: unknown; enabled?: unknown },
  ) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (typeof body?.role_id !== 'string' || !uuid.test(body.role_id)
      || typeof body?.permission_id !== 'string' || !uuid.test(body.permission_id)
      || typeof body?.enabled !== 'boolean') {
      throw new BadRequestException('role_id, permission_id e enabled são obrigatórios e devem ser válidos.');
    }
    return this.admin.setRolePermission(
      this.token(authorization),
      body.role_id,
      body.permission_id,
      body.enabled,
    );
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
