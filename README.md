# Symbraz Connect API - Implementation Notes (as of Auth + Organization)

Notes only cover what's implemented and testable right now. Not a full spec, see the FRD for that.

## Stack

- NestJS, TypeORM, PostgreSQL
- Validation: `class-validator` + `class-transformer`, global `ValidationPipe({ whitelist: true, transform: true })` already wired in `main.ts`

## Required env vars

```
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=postgres
DB_NAME=symbraz
JWT_ACCESS_SECRET=<long random string>
JWT_ACCESS_EXPIRY_SECONDS=900
```

`synchronize: true` is on outside of `production` (`NODE_ENV`), so schema auto-creates on boot. Production relies on migrations; `src/migrations/1797292800000-AddContractConversationType.ts` adds the `contract` conversation enum value for databases with synchronize disabled. A migration runner is not wired into the app yet.

## Auth model

- **Access token**: JWT, `Authorization: Bearer <token>`, default expiry 900s (15 min). Payload: `{ sub, email, roles }`.
- **Refresh token**: opaque random string (not a JWT), returned once at register/login/refresh, stored server-side only as a SHA-256 hash. Rotates on every use, calling `/auth/refresh` consumes the old one and issues a new pair. A leaked, already-used refresh token is dead.
- **Global guard**: `JwtAuthGuard` is registered app-wide (`APP_GUARD`). Every route requires a valid access token by default. Routes are opted out individually with `@Public()`. Currently public: `register`, `login`, `refresh`.
- **Password policy**: min 12 chars, upper, lower, number, special char. Enforced by regex in `RegisterDto`. Breach-list checking (HaveIBeenPwned-style) is not implemented yet.
- No OAuth, phone/OTP, magic link, SSO, or 2FA enrollment yet, only email/password.

## User controller (minimal, not the full profile system)

`UserController` exposes two read-only endpoints over the existing `User` entity:

- `GET /users/me` - current user, resolved from the access token
- `GET /users/:id` - lookup by id, no ownership or visibility check yet

Both return a `UserResponseDto` (hand-mapped, not the raw entity), which deliberately excludes `passwordHash` and any other sensitive column. `UserResponseDto.fromEntity()` is the single place field exposure is decided, add new `User` columns there explicitly rather than assuming they're safe to return.

This is intentionally **not** the full profile system from FRD section 4. No portfolio, no learner/tutor/employer profile schema, no per-field privacy visibility (Public/Registered/Connections/Employers/Private). `GET /users/:id` currently returns the same shape to everyone regardless of who's asking, that's a known gap to close once the real profile + privacy-controls feature is built, not an oversight to "fix" in isolation.

## Organization model

- One `User` can own multiple orgs. `Organization.ownerId` is set from the JWT on creation, not client-supplied.
- `slug` is server-generated from `name` (lowercased, hyphenated, de-duped with a numeric suffix on collision). Never accept `slug` from a client.
- Creating an org auto-creates an `OWNER` membership row for the creator. Ownership and org-membership are two different rows, membership has its own lifecycle (`INVITED` -> `ACTIVE` -> `REMOVED`).
- Being an `OWNER` or `ADMIN` member implicitly satisfies any permission check. `MEMBER` role needs explicit `PermissionVerb`s assigned on invite/update.
- Org verification is document-by-document (`OrganizationVerification`, one row per submission). Org-level `verificationStatus` only flips to `VERIFIED` once every required KYB document type's *latest* submission is `VERIFIED`. Resubmitting after rejection is a new row, old rejected rows are kept for audit history.

### RBAC on Organization endpoints

`OrganizationRoleGuard` + `@RequireOrgPermission(...)`, applied per-route:

| Behavior | Meaning |
|---|---|
| No decorator | Guard not applied, route is open to any authenticated user |
| `@RequireOrgPermission()` (empty) | Must be an `ACTIVE` member of the org, no specific verb required |
| `@RequireOrgPermission(PermissionVerb.X)` | Must be `ACTIVE`, and either `OWNER`/`ADMIN`, or a `MEMBER` holding verb `X` |

Org ID is always read from the `:id` route param, so the guard only works correctly on routes shaped `/organizations/:id/...`.

`reviewVerification` (`PATCH /organizations/:id/verifications/:verificationId/review`) is **intentionally left unguarded by `OrganizationRoleGuard`**. Reviewing KYB documents is a platform Compliance Officer action, not something an org's own admin should be able to do to themselves. It has no guard at all right now, this is a known gap until the Admin module and a `PlatformRoleGuard` exist. Do not treat this endpoint as safe in anything beyond local testing.

## Profile system (Learner / Tutor / Employer)

- Creating a role profile (`POST .../me`) auto-grants that role on `User.roles` via `UserService.addRole`.
- `profile-shared` module: verification badges (award/revoke, no controller endpoint, admin/system-only via `ProfileSharedService`) and per-field visibility settings (`ProfileVisibilitySetting`).
- **Not enforced yet**: visibility settings are stored but nothing reads them, `GET /users/:id` and all profile GETs ignore them.
- **Not enforced yet**: `EmployerProfile.organizationId` has no ownership/membership check against `OrganizationMember`.
- **Not enforced yet**: Tutor sub-resource deletes (`education/:id`, `certifications/:id`, `work-experience/:id`, `portfolio/:id`) have no ownership check.
- **Not enforced yet**: Tutor KYC gate ("mandatory before payment/search visibility") — no KYC module exists.
- Tutor `teachingExperience`/`consultingExperience`/`availability`/`pricing` are full-replace `jsonb` on PATCH, not merged.
- Learner `savedTutorIds`/`communityIds`/`completedCourseIds` and escrow's `relatedEntityType/Id` are un-FK'd placeholders until those modules exist.

## Payments (test)

- Deposits use Paystack test mode for every `CurrencyCode`. Stripe code remains in the repository but no currency routes to it.
- Configure `PAYSTACK_SECRET_KEY=sk_test_xxx`, `PAYSTACK_PUBLIC_KEY=pk_test_xxx`, `PAYSTACK_BASE_URL=https://api.paystack.co`, and `PAYSTACK_CALLBACK_URL=http://localhost:3000/learner/wallet/deposit/callback`. In production, boot fails unless the secret key starts with `sk_`.
- `POST /wallet/me/deposits/initiate` returns `{ transaction, authorizationUrl, accessCode, reference }`. Redirect the user to `authorizationUrl`.
- `POST /wallet/webhooks/paystack` is the source of truth. It verifies `x-paystack-signature` over the raw body, is idempotent, and credits only when the paid amount and currency match the pending transaction.
- `GET /wallet/me/deposits/verify?reference=paystack_...` is the callback fallback. It verifies ownership with the server-side Paystack API and is safe to call after the webhook.
- Money is converted to and from minor units with `decimal.js`, never floating point.
- For local webhook testing, expose the API with a tunnel such as ngrok and set the Paystack dashboard webhook URL (test mode) to `https://<tunnel>/wallet/webhooks/paystack`.
- Paystack test card: `4084 0840 8408 4081`, any future expiry, CVV `408`, OTP `123456`.
- Withdrawals still use the manual Finance Administrator confirmation path. Paystack Transfers requires recipient setup and is a separate ticket.

## Learning Marketplace (Service Listings + Booking + Escrow)

- Listings are owned via `tutorProfileId`/`tutorUserId`, both resolved server-side from the JWT, never client-supplied.
- Booking creation funds escrow immediately (learner's wallet balance debited at booking time, not at acceptance).
- `EscrowHold` gap update: `Booking.escrowHoldId` is now a real FK. `EscrowHold.relatedEntityType`/`relatedEntityId` stays loose (still no FK), since it must also serve future Talent Marketplace projects.
- **Known gap**: commission is a hardcoded 10% (`DEFAULT_COMMISSION_PERCENT`), not admin-configurable, no Admin module yet.
- **Known gap**: cancellation always fully refunds escrow, `ServiceListing.cancellationPolicy` (free-cancel window, late fee, no-show penalty) is stored but not applied.
- **Known gap**: `completeBooking` can be called by either learner or tutor, first call wins, no session-workspace verification exists to confirm a session actually happened.
- No role check on booking creation, any authenticated user can book, not just LEARNER-role holders.


## Communication (Messaging + Meeting workspace)

Full client/event documentation: [`docs/messaging.md`](docs/messaging.md).

- Booking creation auto-creates a `Conversation` (type `booking`) + `Meeting`; contract creation uses type `contract`. Both are scoped via loose `relatedEntityType`/`relatedEntityId`, same pattern as EscrowHold.
- Real-time delivery: Socket.IO namespace `/messaging`. Connect with `auth: { token: <accessToken> }`. Tokens are verified on connect, blocked accounts are rejected, and sockets disconnect when the access token expires.
- On connect, sockets auto-join `user:<id>` and every participant conversation room, so clients receive `newMessage` without emitting `joinConversation` for each conversation. The gateway uses the same CORS allowlist as HTTP (no wildcard).
- `joinConversation` and `sendMessage` return acknowledgement payloads; failures return typed `{ ok: false, error: { code, message } }` and unhandled gateway failures emit a typed `error` event.
- Events: `newMessage`, `typing` (ephemeral room broadcast), `conversationRead` (from `markRead`), and `error`.
- Message content is trimmed, empty/whitespace content is rejected, maximum length is 5000, and `sendMessage` is limited to 30 events per minute per user in memory.
- REST: paginated `GET /conversations/me` inbox (participants, last message, unread count), cursor-paginated `GET /conversations/:id/messages` (`before`, `limit`), `POST /messages` fallback, `PATCH /conversations/:id/read`, and participant-only `GET /meetings/by-entity?type=booking&id=...`.
- **Known gap**: `Meeting` has no real WebRTC/media-server backing. `roomReference` is a placeholder UUID. Section 14's video infra (TURN/STUN, media servers, recording) is not built.
- **Known gap**: only `MessageType.TEXT` supported, no file/image/voice/invoice message types yet.
- **Known gap**: no message edit/delete endpoints yet, columns exist (`editedAt`/`deletedAt`) but are unused.

## Talent Marketplace (Opportunities, Proposals, Contracts, Milestones)

- Accepting a proposal creates a Contract + Milestones and funds one EscrowHold per milestone, all at once, from the employer's wallet.
- Milestone approval releases that milestone's escrow (minus commission) to the expert; contract auto-completes when all milestones are PAID.
- **Known gap**: no ownership/permission checks on proposal review or milestone actions (shortlist/reject/approve/dispute callable by any authenticated user, not just the employer party). Same class of gap as elsewhere, needs a resource-ownership guard.
- **Deferred (not built)**: Teams (experts forming a team to be hired as a unit), Org Talent Pools (saved expert lists), Expert Availability Score, Verified Impact Profiles, Request for Expert (RFE) — all explicitly optional/recommended-later in the FRD.
- Interview stage (section 9) is not modeled as an entity, assumed to happen via the Communication module's messaging/meeting once a proposal is shortlisted.

## Admin (Roles, Audit, Disputes)

- Admin roles are internal grants (`AdminAssignment`), never selectable at registration. **Bootstrap gap**: the first SUPER_ADMIN must be inserted directly via DB/migration, no self-service path exists by design.
- `PlatformRoleGuard` + `@RequireAdminRole(...)`: SUPER_ADMIN bypasses all checks, same pattern as OrganizationRoleGuard's owner/admin bypass.
- `OrganizationController.reviewVerification` is now gated by `PlatformRoleGuard` (COMPLIANCE_ADMIN), closing the gap flagged since the Organization step.
- Audit logging covers only admin actions taken through this module (role grants, suspensions, dispute resolutions). **Not** a global interceptor over every critical action platform-wide yet.
- Dispute resolution calls `WalletService.releaseEscrow`/`refundEscrow` directly but does **not** reconcile the underlying Booking/Milestone status, cross-module sync is a follow-up.
- Only RELEASE_TO_PAYEE / REFUND_TO_PAYER resolutions supported, no partial/split resolution, WalletService has no partial-release method yet.




## Known gaps / deferred (don't file these as bugs)

- Migration runner not configured; production schema changes still need the migration file applied manually
- `reviewVerification` has zero access control right now
- No email/phone verification flow (fields exist on `User`, nothing sets them outside `markEmailVerified` being called manually)
- No 2FA despite the entity columns existing
- `GET /users/:id` has no visibility/privacy control, returns the same fields to any authenticated caller (see User controller section above)
- Wallet, Learning Marketplace, Talent Marketplace, Community, AI: not started




### TO DOs
### Per the FRD's own numbered order:

1.    Identity & Auth + basic security, done (email/password, JWT, refresh tokens; OAuth/SSO/2FA/phone-OTP still deferred)
2.   Technical foundation, done alongside #1 (API gateway equivalent, core     DBschema, module structure)
3.   Wallet core, just finished (Fiat ledger + escrow, crypto deferred)
4.   Profile system 
5.   Dashboard shell + navigation (frontend)
6.   Learning Marketplace booking + escrow release
7.   Communication core (messaging + video) 
8.   Talent Marketplace 
9.   Admin/ops basics
10.  Community Platform ← next
11.  AI layer
12.  Crypto/Web3, SSO, multi-tenant, gamification