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
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { ApiStandardResponse } from '../common/decorators/api-standard-response.decorator';
import { TalentMarketplaceService } from './talent-marketplace.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { type ICurrentUser } from '../common/interfaces/current-user.interface';
import { RequireVerifiedGuard } from '../auth/guards/require-verified.guard';
import { CreateOpportunityDto } from './dtos/create-opportunity.dto';
import { UpdateOpportunityDto } from './dtos/update-opportunity.dto';
import { CreateProposalDto } from './dtos/create-proposal.dto';
import { AcceptProposalDto } from './dtos/accept-proposal.dto';
import { SubmitMilestoneDto } from './dtos/submit-milestone.dto';
import { Opportunity } from './entities/opportunity.entity';
import { Proposal } from './entities/proposal.entity';
import { Contract } from './entities/contract.entity';
import { Milestone } from './entities/milestone.entity';
import { ErrorResponseDto } from '../common/dtos/error-response.dto';

@ApiTags('Talent Marketplace')
@ApiBearerAuth('access-token')
@Controller()
export class TalentMarketplaceController {
  constructor(private readonly service: TalentMarketplaceService) {}

  @Post('opportunities')
  @ApiOperation({ summary: 'Create an opportunity' })
  @ApiOkResponse({ type: Opportunity })
  create(@CurrentUser() user: ICurrentUser, @Body() dto: CreateOpportunityDto) {
    return this.service.createOpportunity(user.id, dto);
  }

  @Patch('opportunities/:id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
    @Body() dto: UpdateOpportunityDto,
  ) {
    return this.service.updateOpportunity(id, user.id, dto);
  }

  @Patch('opportunities/:id/publish')
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.publishOpportunity(id, user.id);
  }

  @Patch('opportunities/:id/close')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: ICurrentUser,
  ) {
    return this.service.closeOpportunity(id, user.id);
  }

  @Get('opportunities/me')
  listMine(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyOpportunities(user.id);
  }

  @Get('opportunities/:id')
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getOpportunity(id);
  }

  @Get('opportunities')
  @ApiOperation({ summary: 'Search open opportunities' })
  @ApiOkResponse({ type: Opportunity, isArray: true })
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
  @ApiOkResponse({ type: Proposal })
  @ApiResponse({
    status: 403,
    type: ErrorResponseDto,
    description:
      'Email and phone verification are required to perform this action',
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
  @ApiOkResponse({ type: Proposal, isArray: true })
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
  listMyProposals(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyProposals(user.id);
  }

  @Patch('proposals/:id/shortlist')
  @ApiOperation({ summary: 'Shortlist a proposal (opportunity owner)' })
  @ApiOkResponse({ type: Proposal })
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
  @ApiOkResponse({ type: Proposal })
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
  @ApiOkResponse({ type: Proposal })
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
  @ApiStandardResponse(Contract, 201)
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
  listMyContracts(@CurrentUser() user: ICurrentUser) {
    return this.service.listMyContracts(user.id);
  }

  @Get('contracts/:id')
  getContract(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getContract(id);
  }

  @Get('contracts/:id/milestones')
  @ApiOkResponse({ type: Milestone, isArray: true })
  listMilestones(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.listMilestones(id);
  }

  @Patch('milestones/:id/submit')
  @ApiOperation({ summary: 'Expert submits deliverables for a milestone' })
  @ApiOkResponse({ type: Milestone })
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
  @ApiOkResponse({ type: Milestone })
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
  @ApiOkResponse({ type: Milestone })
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
