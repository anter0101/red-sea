import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { CompanySettingsService } from './company-settings.service';
import { UpdateCompanySettingsDTO } from './dtos/update-company-settings.dto';

@Controller('api/company-settings')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('company-settings')
export class CompanySettingsController {
  constructor(private readonly companySettingsService: CompanySettingsService) {}

  @Get()
  @RequirePermission(['accounting', 'billing'], 'view')
  @ApiOperation({ summary: 'Get the Red Sea company header used on invoices' })
  get() {
    return this.companySettingsService.get();
  }

  @Put()
  @RequirePermission('accounting', 'edit')
  @ApiOperation({ summary: 'Update the Red Sea company header used on invoices' })
  update(@Body() body: UpdateCompanySettingsDTO, @AuthUser() user: { email?: string }) {
    return this.companySettingsService.update(body, user?.email);
  }
}
