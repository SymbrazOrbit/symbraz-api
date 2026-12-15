import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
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
import {
  ApiPaginatedResponse,
  ApiStandardArrayResponse,
  ApiStandardResponse,
} from '../common/decorators/api-standard-response.decorator';
import { TalentMarketplaceService } from './talent-marketplace.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { CreateOpportunityDto } from './dtos/create-opportunity.dto';
import { UpdateOpportunityDto } from './dtos/update-opportunity.dto';
import { CreateProposalDto } from './dtos/create-proposal.dto';
import { AcceptProposalDto } from './dtos/accept-proposal.dto';
import { SubmitMilestoneDto } from './dtos/submit-milestone.dto';
import { OpportunityResponseDto } from './dtos/opportunity-response.dto';
import { ProposalResponseDto } from './dtos/proposal-response.dto';
import { ContractResponseDto } from './dtos/contract-response.dto';
import { MilestoneResponseDto } from './dtos/milestone-response.dto';
import { EmployerProposalsQueryDto } from './dtos/employer-proposals-query.dto';
import { EmployerOpportunityStatsDto } from './dtos/employer-opportunity-stats.dto';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';

@ApiTags('Talent Marketplace')
@ApiBearerAuth('access-token')
@Controller()
export class TalentMarketplaceController {
  constructor(private readonly service: TalentMarketplaceService) {}

  @Post('opportunities')
  @ApiOperation({ summary: 'Create an opportunity' })
  @ApiStandardResponse(OpportunityResponseDto, 201)
  create(@CurrentUser() user: ICurrentUser, @Body() dto: CreateOpportunityDto) {
    return this.service.createOpportunity(user.id, dto);
  }

  @Patch('opportunities/:id')
  @ApiStandardResponse(OpportunityResponseDto)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateOpportunityDto,
  ) {
    return this.service.updateOpportunity(id, user.id, dto);
  }

  @Patch('opportunities/:id/publish')
  @ApiStandardResponse(OpportunityResponseDto)
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.publishOpportunity(id, user.id);
  }

  @Patch('opportunities/:id/close')
  @ApiStandardResponse(OpportunityResponseDto)
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.closeOpportunity(id, user.id);
  }

  @Get('opportunities/me')
  @ApiOperation({ summary: "List the caller's opportunities" })
  @ApiStandardArrayResponse(OpportunityResponseDto)
  listMine(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyOpportunities(user.id);
  }

  @Get('opportunities/me/stats')
  @ApiOperation({
    summary: "Get dashboard counts for the caller's opportunities",
  })
  @ApiStandardResponse(EmployerOpportunityStatsDto)
  stats(@CurrentUser() user: ICurrentUser) {
    return this.service.getMyOpportunityStats(user.id);
  }

  @Get('opportunities/:id')
  @ApiStandardResponse(OpportunityResponseDto)
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getOpportunity(id);
  }

  @Get('opportunities')
  @ApiOperation({ summary: 'Search open opportunities' })
  @ApiStandardArrayResponse(OpportunityResponseDto)
  search(
    @Query('skill') skill?: string,
    @Query('industry') industry?: string,
    @Query('type') type?: string,
  ) {
    return this.service.searchOpportunities({ skill, industry, type });
  }

  @UseGuards(RequireVerifiedGuard)
  @Post('opportunities/:id/proposals')
  @ApiOperation({ summary: 'Submit a proposal to an opportunity' })
  @ApiStandardResponse(ProposalResponseDto, 201)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description:
      'Email and phone verification are required, or the caller owns the opportunity',
  })
  @ApiResponse({
    status: 409,
    type: ErrorResponseDto,
    description:
      'The caller already has an active proposal on this opportunity',
  })
  submitProposal(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: CreateProposalDto,
  ) {
    return this.service.submitProposal(id, user.id, dto);
  }

  @Get('opportunities/:id/proposals')
  @ApiOperation({
    summary: 'List proposals for an opportunity (employer view)',
  })
  @ApiStandardArrayResponse(ProposalResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the opportunity owner can list its proposals',
  })
  listProposals(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.listProposalsForOpportunity(id, user.id);
  }

  @Get('proposals/me')
  @ApiOperation({
    summary: 'Proposals you submitted as an expert',
    description:
      'Returns proposals authored by the caller. Employers should use GET /proposals/received instead.',
  })
  @ApiStandardArrayResponse(ProposalResponseDto)
  listMyProposals(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyProposals(user.id);
  }

  @Get('proposals/received')
  @ApiOperation({
    summary: 'Proposals received on opportunities you own',
    description:
      'Supports optional status and opportunityId filters plus page/limit pagination.',
  })
  @ApiPaginatedResponse(ProposalResponseDto)
  listReceived(
    @CurrentUser() user: ICurrentUser,
    @Query() query: EmployerProposalsQueryDto,
  ) {
    return this.service.listReceivedProposals(user.id, query);
  }

  @Get('proposals/:id')
  @ApiOperation({
    summary: 'Get a proposal by id',
    description:
      'Only the opportunity owner or the proposal author can view the proposal.',
  })
  @ApiStandardResponse(ProposalResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'The caller is not the opportunity owner or proposal author',
  })
  getProposal(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.getProposal(id, user.id);
  }

  @Patch('proposals/:id/shortlist')
  @ApiOperation({ summary: 'Shortlist a proposal (opportunity owner)' })
  @ApiStandardResponse(ProposalResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the opportunity owner can shortlist a proposal',
  })
  shortlist(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.shortlistProposal(id, user.id);
  }

  @Patch('proposals/:id/reject')
  @ApiOperation({ summary: 'Reject a proposal (opportunity owner)' })
  @ApiStandardResponse(ProposalResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the opportunity owner can reject a proposal',
  })
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.rejectProposal(id, user.id);
  }

  @Patch('proposals/:id/request-revision')
  @ApiOperation({
    summary: 'Request a revision on a proposal (opportunity owner)',
  })
  @ApiStandardResponse(ProposalResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the opportunity owner can request a revision',
  })
  requestRevision(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.requestProposalRevision(id, user.id);
  }

  @Patch('proposals/:id/withdraw')
  @ApiOperation({ summary: 'Withdraw a proposal' })
  @ApiStandardResponse(ProposalResponseDto)
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.withdrawProposal(id, user.id);
  }

  @Post('proposals/:id/accept')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Accept a proposal, generating a Contract and funding escrow for every milestone',
    description:
      'Validates the proposal budget, milestone amounts and employer wallet balance, then atomically accepts the proposal, ' +
      'creates the contract and milestones, funds escrow for every milestone, fills the opportunity when enough experts ' +
      'have been accepted, and creates the contract workspace. The response includes the contract with its milestones.',
  })
  @ApiStandardResponse(ContractResponseDto, 201)
  @ApiResponse({
    status: 400,
    type: ErrorResponseDto,
    description:
      'Invalid payload, empty or non-positive milestones, milestone total mismatch, milestone total above budgetMax, ' +
      'insufficient employer balance, proposal not shortlisted/submitted, or opportunity not open',
  })
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the opportunity owner can accept a proposal',
  })
  accept(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: AcceptProposalDto,
  ) {
    return this.service.acceptProposal(id, user.id, dto);
  }

  @Get('contracts/me')
  @ApiOperation({ summary: "List the caller's contracts" })
  @ApiStandardArrayResponse(ContractResponseDto)
  listMyContracts(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyContracts(user.id);
  }

  @Get('contracts/:id')
  @ApiOperation({ summary: 'Get a contract by id' })
  @ApiStandardResponse(ContractResponseDto)
  getContract(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getContract(id);
  }

  @Get('contracts/:id/milestones')
  @ApiOperation({ summary: 'List milestones for a contract' })
  @ApiStandardArrayResponse(MilestoneResponseDto)
  listMilestones(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.listMilestones(id);
  }

  @Patch('milestones/:id/submit')
  @ApiOperation({ summary: 'Expert submits deliverables for a milestone' })
  @ApiStandardResponse(MilestoneResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the contract expert can submit a milestone',
  })
  submitMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: SubmitMilestoneDto,
  ) {
    return this.service.submitMilestone(id, user.id, dto.deliverableUrls);
  }

  @Patch('milestones/:id/approve')
  @ApiOperation({
    summary:
      'Employer approves a milestone, releasing its escrow to the expert',
  })
  @ApiStandardResponse(MilestoneResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'Only the contract employer can approve a milestone',
  })
  approveMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.approveMilestone(id, user.id);
  }

  @Patch('milestones/:id/dispute')
  @ApiOperation({ summary: 'Employer or expert disputes a milestone' })
  @ApiStandardResponse(MilestoneResponseDto)
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description: 'You are not a party to this contract',
  })
  disputeMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.disputeMilestone(id, user.id);
  }
}
