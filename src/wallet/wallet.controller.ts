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
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { InitiateDepositDto } from './dtos/initiate-deposit.dto';
import { InitiateDepositResponseDto } from './dtos/initiate-deposit-response.dto';
import { VerifyDepositQueryDto } from './dtos/verify-deposit-query.dto';
import { ConfirmDepositDto } from './dtos/confirm-deposit.dto';
import { RequestWithdrawalDto } from './dtos/request-withdrawal.dto';
import { ConfirmWithdrawalDto } from './dtos/confirm-withdrawal.dto';
import { TransferFundsDto } from './dtos/transfer-funds.dto';
import { TransferResultDto } from './dtos/transfer-result.dto';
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
import { ManualPaymentConfirmationGuard } from './guards/manual-payment-confirmation.guard';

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
  @ApiStandardArrayResponse(WalletTransaction)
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

  @UseGuards(RequireVerifiedGuard)
  @Post('me/deposits/initiate')
  @ApiOperation({
    summary: 'Initiate a deposit',
    description:
      'Creates a PENDING transaction and returns a Paystack authorizationUrl to redirect the user to. The balance is credited only after Paystack confirms the payment.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Email and phone verification are required to perform this action',
  })
  @ApiResponse({
    status: 502,
    description: 'Payment gateway unavailable',
  })
  @ApiStandardResponse(InitiateDepositResponseDto, 201)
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

  @Get('me/deposits/verify')
  @ApiOperation({
    summary: 'Verify a deposit with Paystack',
    description:
      'Server side fallback for the Paystack callback page. Loads the user-owned pending transaction, verifies the reference with Paystack, and applies the same confirmation path as the webhook. Safe to call after the webhook.',
  })
  @ApiResponse({
    status: 403,
    description: 'The transaction does not belong to the current user',
  })
  @ApiResponse({
    status: 404,
    description: 'Deposit transaction not found',
  })
  @ApiResponse({
    status: 502,
    description: 'Payment gateway unavailable',
  })
  @ApiStandardResponse(WalletTransaction)
  verifyDeposit(
    @CurrentUser() user: ICurrentUser,
    @Query() query: VerifyDepositQueryDto,
  ) {
    return this.walletService.verifyDeposit(user.id, query.reference);
  }

  @UseGuards(PlatformRoleGuard, ManualPaymentConfirmationGuard)
  @RequireAdminRole(AdminRole.FINANCE_ADMIN)
  @Post('deposits/:transactionId/confirm')
  @ApiOperation({
    summary: 'Manually confirm a deposit (FINANCE_ADMIN, testing only)',
    description:
      'TESTING-ONLY path for Finance Administrators to confirm a deposit that was NOT settled through a verified gateway webhook. Production deposits are confirmed by POST /wallet/webhooks/paystack or /wallet/webhooks/stripe after signature verification. Disabled unless ALLOW_MANUAL_PAYMENT_CONFIRMATION is true. Any non-FINANCE_ADMIN caller gets a 403.',
  })
  @ApiResponse({ status: 403, description: 'Requires the finance_admin role' })
  @ApiResponse({
    status: 404,
    description: 'Manual payment confirmation is disabled',
  })
  @ApiStandardResponse(WalletTransaction, 201)
  confirmDeposit(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: ConfirmDepositDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.walletService.confirmDepositManually(
      transactionId,
      dto.succeeded,
      dto.gatewayReference,
      user.id,
    );
  }

  @UseGuards(RequireVerifiedGuard)
  @Post('me/withdrawals/request')
  @ApiOperation({
    summary: 'Request a withdrawal',
    description:
      'Debits balance immediately into a pending state, funds are not spendable again unless the withdrawal fails.',
  })
  @ApiResponse({
    status: 403,
    description:
      'Email and phone verification are required to perform this action',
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

  @UseGuards(PlatformRoleGuard, ManualPaymentConfirmationGuard)
  @RequireAdminRole(AdminRole.FINANCE_ADMIN)
  @Post('withdrawals/:transactionId/confirm')
  @ApiOperation({
    summary:
      'Manually confirm or fail a withdrawal (FINANCE_ADMIN, testing only)',
    description:
      'TESTING-ONLY path for Finance Administrators to confirm a withdrawal payout that was NOT settled through a verified gateway webhook. Production payouts are settled by POST /wallet/webhooks/paystack or /wallet/webhooks/stripe after signature verification. Disabled unless ALLOW_MANUAL_PAYMENT_CONFIRMATION is true. Any non-FINANCE_ADMIN caller gets a 403.',
  })
  @ApiResponse({ status: 403, description: 'Requires the finance_admin role' })
  @ApiResponse({
    status: 404,
    description: 'Manual payment confirmation is disabled',
  })
  @ApiStandardResponse(WalletTransaction, 201)
  confirmWithdrawal(
    @Param('transactionId', ParseUUIDPipe) transactionId: string,
    @Body() dto: ConfirmWithdrawalDto,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.walletService.confirmWithdrawalManually(
      transactionId,
      dto.succeeded,
      user.id,
      dto.gatewayReference,
    );
  }

  @UseGuards(RequireVerifiedGuard)
  @Post('me/transfers')
  @ApiOperation({
    summary: 'Transfer funds internally to another user, same currency',
  })
  @ApiResponse({
    status: 403,
    description:
      'Email and phone verification are required to perform this action',
  })
  @ApiStandardResponse(TransferResultDto, 201)
  transfer(@CurrentUser() user: ICurrentUser, @Body() dto: TransferFundsDto) {
    return this.walletService.transfer(
      user.id,
      dto.toUserId,
      dto.currency,
      dto.amount,
      dto.description,
    );
  }

  @Get('escrow/:id')
  @ApiOperation({ summary: 'Get an escrow hold by id' })
  @ApiStandardResponse(EscrowHold)
  getEscrowHold(@Param('id', ParseUUIDPipe) id: string) {
    return this.walletService.getEscrowHold(id);
  }

  @UseGuards(PlatformRoleGuard)
  @RequireAdminRole(AdminRole.FINANCE_ADMIN)
  @Post('escrow/:id/dispute')
  @ApiOperation({
    summary: 'Mark an escrow hold as disputed, pausing release',
    description:
      "FINANCE_ADMIN only. In production this is triggered by the Learning/Talent Marketplace services and admins on the caller's behalf, not directly by an end-user client.",
  })
  @ApiStandardResponse(EscrowHold, 201)
  @ApiResponse({
    status: 403,
    description: 'Requires the finance_admin role',
  })
  disputeEscrow(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DisputeEscrowDto,
  ) {
    return this.walletService.disputeEscrow(id, dto.reason);
  }
}
