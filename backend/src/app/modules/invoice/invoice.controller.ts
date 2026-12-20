import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { DataSource } from 'typeorm';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { HeaderUtil } from 'src/core/utils/header-util';
import { PageRequest, pageRequestSortString } from 'src/core/utils/pagination.entity';
import type { Request } from 'src/core/utils/request';
import { withTransaction } from 'src/core/utils/transaction';
import { CreateInvoiceDTO } from './dtos/create-invoice.dto';
import { QueryInvoiceDTO } from './dtos/query-invoice.dto';
import { InvoiceService } from './invoice.service';
import { CollectInvoicesDTO } from './dtos/collect-invoices.dto';
import { InvoiceCollectionService } from './invoice-collection.service';

@Controller('api/invoices')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('invoice-module')
export class InvoiceController {
  constructor(
    private readonly invoiceService: InvoiceService,
    private readonly dataSource: DataSource,
    private readonly collectionService: InvoiceCollectionService,
  ) {}

  @Post('collect')
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Collect invoices of one client into a receipt voucher' })
  collect(@Body() body: CollectInvoicesDTO, @AuthUser() user: { email?: string }) {
    return this.collectionService.collect(body, user?.email);
  }

  @Post('preview')
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Preview the invoice journal before issuing' })
  preview(@Body() body: CreateInvoiceDTO) {
    return this.invoiceService.preview(body);
  }

  @Post()
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Issue one invoice for the selected journeys' })
  issue(@Body() body: CreateInvoiceDTO, @AuthUser() user: { email?: string }) {
    return withTransaction(this.dataSource, (manager) =>
      this.invoiceService.issue(body, user?.email, manager),
    );
  }

  @Get()
  @RequirePermission('billing', 'view')
  @ApiOperation({ summary: 'List invoices' })
  async findAll(@Req() req: Request, @Query() query: QueryInvoiceDTO) {
    const pageRequest = new PageRequest(
      +(query.page ?? 1),
      +(query.pageSize ?? 10),
      pageRequestSortString(query.sortField, query.sortOrder),
    );
    const [rows, count] = await this.invoiceService.findAndCount(query);
    HeaderUtil.addPaginationHeaders(
      req.res!,
      count,
      pageRequest.page,
      count > pageRequest.page * pageRequest.size,
    );
    return rows;
  }

  @Get(':id')
  @RequirePermission('billing', 'view')
  @ApiOperation({ summary: 'Get one invoice' })
  async findOne(@Param('id', ParseIntPipe) id: number) {
    const invoice = await this.invoiceService.findById(id);
    if (!invoice) throw new NotFoundException('الفاتورة غير موجودة');
    return invoice;
  }
}
