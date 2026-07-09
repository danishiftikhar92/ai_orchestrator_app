import { Body, Controller, Post } from '@nestjs/common';
import { ScreenTenantDto } from '../../dto/tenant-screening/screen-tenant.dto';
import { TenantScreeningResponseDto } from '../../dto/tenant-screening/tenant-screening-response.dto';
import { TenantScreeningService } from './tenant-screening.service';

@Controller('tenant-screening')
export class TenantScreeningController {
  constructor(
    private readonly tenantScreeningService: TenantScreeningService,
  ) {}

  @Post('screen')
  screen(
    @Body() dto: ScreenTenantDto,
  ): TenantScreeningResponseDto {
    return this.tenantScreeningService.screen(dto);
  }
}
