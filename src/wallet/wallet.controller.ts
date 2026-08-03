import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { WalletService } from './wallet.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { PlatformRoleGuard } from '../admin/guards/platform-role.guard';
import { RequireAdminRole } from '../admin/decorators/require-admin-role.decorator';
import { AdminRole } from '../admin/enums/admin-role.enum';
import { InitiateDepositDto } from './dtos/initiate-deposit.dto';
import { ConfirmDepositDto } from './dtos/confirm-deposit.dto';
import { RequestWithdrawalDto } from './dtos/request-withdrawal.dto';
import { ConfirmWithdrawalDto } from './dtos/confirm-withdrawal.dto';
import { TransferFundsDto } from './dtos/transfer-funds.dto';
import { CreateEscrowHoldDto } from './dtos/create-escrow-hold.dto';
import { ReleaseEscrowDto } from './dtos/release-escrow.dto';
import { RefundEscrowDto } from './dtos/refund-escrow.dto';
import { DisputeEscrowDto } from './dtos/dispute-escrow.dto';
import { WalletTransaction } from './entities/wallet-transaction.entity';
import { Wallet } from './entities/wallet.entity';
import { WalletBalance } from './entities/wallet-balance.entity';
import { CurrencyCode } from './enums/currency-code.enum';
import { EscrowHold } from './entities/escrow-hold.entity';
import {
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from 'src/common/decorators/api-standard-response.decorator';

@ApiTags('Wallet')
@ApiBearerAuth('access-token')
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get('me')
  @ApiOperation({
    summary: "Get (or auto-provision) the current user's wallet",
  })
  @ApiStandardResponse(Wallet)
  getMyWallet(@CurrentUser() user: ICurrentUser) {
    return this.walletService.getMyWallet(user.id);
  }

  @Get('me/balances')
  @ApiOperation({ summary: 'List balances per currency for the current user' })
  @ApiStandardArrayResponse(WalletBalance)
  getMyBalances(@CurrentUser() user: ICurrentUser) {
    return this.walletService.getMyBalances(user.id);
  }

  @Get('me/transactions')
  @ApiOperation({
    summary: "List the current user's transaction history, filterable",
  })
  @ApiStandardArrayResponse(WalletTransaction, 201)
  getMyTransactions(
    @CurrentUser() user: ICurrentUser,
    @Query('currency') currency?: CurrencyCode,
    @Query('type') type?: string,
    @Query('status') status?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.walletService.getMyTransactions(user.id, {
      currency,
      type,
      status,
      fromDate: fromDate ? new Date(fromDate) : undefined,
      toDate: toDate ? new Date(toDate) : undefined,
    });
  }

  @Post('me/deposits/initiate')
  @ApiOperation({
    summary: 'Initiate a deposit',
    description:
      'Creates a PENDING transaction and resolves which gateway (Paystack/Stripe) would handle it. Does not credit the balance yet.',
  })
  @ApiStandardResponse(WalletTransaction, 201)
  initiateDeposit(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: InitiateDepositDto,
  ) {
    return this.walletService.initiateDeposit(
      user.id,
      dto.currency,
      dto.amount,
      dto.description,
    );
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.FINANCE_ADMIN)
  @Post('deposits/:transactionId/confirm')
  @ApiOperation({
    summary: 'Manually confirm a deposit (FINANCE_ADMIN, testing only)',
    description:
      'TESTING-ONLY path for Finance Administrators to confirm a deposit that was NOT settled through a verified gateway webhook. Production deposits are confirmed by POST /wallet/webhooks/paystack or /wallet/webhooks/stripe after signature verification. Any non-FINANCE_ADMIN caller gets a 403.',
  })
  @ApiResponse({ status: 403, description: 'Requires the finance_admin role' })
  @ApiStandardResponse(WalletTransaction, 201)
  confirmDeposit(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: ConfirmDepositDto,
  ) {
    return this.walletService.confirmDeposit(
      transactionId,
      dto.succeeded,
      dto.gatewayReference,
    );
  }

  @Post('me/withdrawals/request')
  @ApiOperation({
    summary: 'Request a withdrawal',
    description:
      'Debits balance immediately into a pending state, funds are not spendable again unless the withdrawal fails.',
  })
  @ApiStandardResponse(WalletTransaction, 201)
  requestWithdrawal(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: RequestWithdrawalDto,
  ) {
    return this.walletService.requestWithdrawal(
      user.id,
      dto.currency,
      dto.amount,
      dto.description,
    );
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.FINANCE_ADMIN)
  @Post('withdrawals/:transactionId/confirm')
  @ApiOperation({
    summary:
      'Manually confirm or fail a withdrawal (FINANCE_ADMIN, testing only)',
    description:
      'TESTING-ONLY path for Finance Administrators to confirm a withdrawal payout that was NOT settled through a verified gateway webhook. Production payouts are settled by POST /wallet/webhooks/paystack or /wallet/webhooks/stripe after signature verification. Any non-FINANCE_ADMIN caller gets a 403.',
  })
  @ApiResponse({ status: 403, description: 'Requires the finance_admin role' })
  @ApiStandardResponse(WalletTransaction, 201)
  confirmWithdrawal(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: ConfirmWithdrawalDto,
  ) {
    return this.walletService.confirmWithdrawal(
      transactionId,
      dto.succeeded,
      dto.gatewayReference,
    );
  }

  @Post('me/transfers')
  @ApiOperation({
    summary: 'Transfer funds internally to another user, same currency',
  })
  // @ApiStandardResponse(TransferResultDto, 201)
  transfer(@CurrentUser() user: ICurrentUser, @Body() dto: TransferFundsDto) {
    return this.walletService.transfer(
      user.id,
      dto.toUserId,
      dto.currency,
      dto.amount,
      dto.description,
    );
  }

  @Post('escrow')
  @ApiOperation({
    summary: 'Create an escrow hold (learner/employer pays into escrow)',
    description:
      'In production this should be called by the Learning/Talent Marketplace services at booking/hiring time, not directly by an end-user client. Exposed here for testing until those modules exist.',
  })
  @ApiStandardResponse(EscrowHold, 201)
  createEscrowHold(
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateEscrowHoldDto,
  ) {
    return this.walletService.createEscrowHold({
      payerUserId: user.id,
      payeeUserId: dto.payeeUserId,
      currency: dto.currency,
      amount: dto.amount,
      commissionPercent: dto.commissionPercent,
      relatedEntityType: dto.relatedEntityType,
      relatedEntityId: dto.relatedEntityId,
      autoReleaseAt: dto.autoReleaseAt
        ? new Date(dto.autoReleaseAt)
        : undefined,
    });
  }

  @Get('escrow/:id')
  @ApiOperation({ summary: 'Get an escrow hold by id' })
  @ApiStandardResponse(EscrowHold)
  getEscrowHold(@Param('id', ParseUUIDPipe) id: string) {
    return this.walletService.getEscrowHold(id);
  }

  @Post('escrow/:id/release')
  @ApiOperation({
    summary: 'Release an escrow hold to the payee',
    description:
      "No permission check yet, should eventually require the release trigger's corresponding actor (tutor marking session complete, employer confirming delivery, or an admin) rather than any authenticated user.",
  })
  @ApiStandardResponse(EscrowHold, 201)
  releaseEscrow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReleaseEscrowDto,
  ) {
    return this.walletService.releaseEscrow(id, dto.trigger);
  }

  @Post('escrow/:id/refund')
  @ApiOperation({ summary: 'Refund an escrow hold back to the payer' })
  @ApiStandardResponse(EscrowHold, 201)
  refundEscrow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RefundEscrowDto,
  ) {
    return this.walletService.refundEscrow(id, dto.reason);
  }

  @Post('escrow/:id/dispute')
  @ApiOperation({ summary: 'Mark an escrow hold as disputed, pausing release' })
  @ApiStandardResponse(EscrowHold, 201)
  disputeEscrow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DisputeEscrowDto,
  ) {
    return this.walletService.disputeEscrow(id, dto.reason);
  }
}
