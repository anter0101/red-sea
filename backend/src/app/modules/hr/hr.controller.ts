import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AuthGuard, PermissionsGuard, RequirePermission } from 'src/core/security';
import { ExpiringDocumentsDTO, ExpiringDocumentsQueryDTO } from './dtos/expiring-documents.dto';
import { ExpiringDocumentsService } from './expiring-documents.service';

@Controller('api/hr')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('hr-module')
export class HrController {
  constructor(private readonly expiringDocuments: ExpiringDocumentsService) {}

  @Get('/expiring-documents')
  @RequirePermission('hr', 'view')
  @ApiOperation({ summary: 'People documents that expired or expire within N days' })
  @ApiResponse({ status: 200, type: ExpiringDocumentsDTO })
  findExpiring(@Query() query: ExpiringDocumentsQueryDTO): Promise<ExpiringDocumentsDTO> {
    return this.expiringDocuments.find(query.days);
  }
}
