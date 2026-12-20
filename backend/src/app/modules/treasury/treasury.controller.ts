import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthGuard, AuthUser, PermissionsGuard, RequirePermission } from 'src/core/security';
import { HeaderUtil } from 'src/core/utils/header-util';
import type { Request } from 'src/core/utils/request';
import { BankAccountService } from './bank-account.service';
import { CheckService } from './check.service';
import {
  CreateBankAccountDTO,
  CreateCheckDTO,
  CreateVoucherDTO,
  QueryCheckDTO,
  QueryVoucherDTO,
  SettleCheckDTO,
} from './dtos/treasury.dto';
import { VoucherService } from './voucher.service';

type User = { email?: string };

function paginate(req: Request, count: number, query: { page?: number; pageSize?: number }) {
  const page = Number(query.page ?? 1);
  const size = Number(query.pageSize ?? 10);
  HeaderUtil.addPaginationHeaders(req.res!, count, page, count > page * size);
}

@Controller('api/bank-accounts')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('treasury')
export class BankAccountController {
  constructor(private readonly bankAccounts: BankAccountService) {}

  @Get()
  @RequirePermission('billing', 'view')
  @ApiOperation({ summary: 'List the company bank accounts' })
  findAll() {
    return this.bankAccounts.findAll();
  }

  @Post()
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Add a bank account and its chart account' })
  create(@Body() body: CreateBankAccountDTO, @AuthUser() user: User) {
    return this.bankAccounts.create(body, user?.email);
  }
}

@Controller('api/vouchers')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('treasury')
export class VoucherController {
  constructor(private readonly vouchers: VoucherService) {}

  @Get()
  @RequirePermission('billing', 'view')
  @ApiOperation({ summary: 'List receipt and payment vouchers' })
  async findAll(@Req() req: Request, @Query() query: QueryVoucherDTO) {
    const [rows, count] = await this.vouchers.findAndCount(query);
    paginate(req, count, query);
    return rows;
  }

  @Post()
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Issue a receipt or payment voucher' })
  issue(@Body() body: CreateVoucherDTO, @AuthUser() user: User) {
    return this.vouchers.issue(body, user?.email);
  }
}

@Controller('api/checks')
@ApiBearerAuth()
@UseGuards(AuthGuard, PermissionsGuard)
@ApiTags('treasury')
export class CheckController {
  constructor(private readonly checks: CheckService) {}

  @Get()
  @RequirePermission('billing', 'view')
  @ApiOperation({ summary: 'List received and issued checks' })
  async findAll(@Req() req: Request, @Query() query: QueryCheckDTO) {
    const [rows, count] = await this.checks.findAndCount(query);
    paginate(req, count, query);
    return rows;
  }

  @Post()
  @RequirePermission('billing', 'create')
  @ApiOperation({ summary: 'Receive a check by hand, or issue one' })
  register(@Body() body: CreateCheckDTO, @AuthUser() user: User) {
    return this.checks.register(body, user?.email);
  }

  @Post(':id/settle')
  @RequirePermission('billing', 'edit')
  @ApiOperation({ summary: 'Collect a received check or pay an issued one' })
  settle(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: SettleCheckDTO,
    @AuthUser() user: User,
  ) {
    return this.checks.settle(id, body, user?.email);
  }
}
