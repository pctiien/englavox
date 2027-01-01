# Architecture Refactor Proposal — Feature-First Layout (2027)

**Status:** Approved by the owner on 2027-01-01; implemented in Phases 1-5 (see the implementation
notes in §9). The optional Phase 6 (controller layering cleanup) remains deferred unless separately
requested. H1b UI mockups were a separate approval and are not covered by this refactor.
**UI impact:** None — this is a code-organization refactor. API paths, response shapes, database
schema, Flyway migrations, worker contracts and UI behavior must stay unchanged.
**Owner decision:** approved as written on 2027-01-01; see the recorded decisions in §8. Approval
of this proposal is separate from approval of the H1b mockups in `mockups/`.

## 1. Why refactor

The repository currently has two conventions:

- The H1a learner module is feature-first: `com.ielts.speaking.learner.<feature>.<layer>`, and each
  feature owns its controller, service, repository, entity and dto classes.
- Everything older is layer-first: one global `controller`, `service`, `repository`, `entity`, `dto`
  package. Reading a feature means jumping across five packages, and ownership of DTOs and entities
  is ambiguous (`ActivePlanDto` is used by both `AccountService` and `PlanQueueService`).

The target keeps the proven H1a convention and applies it to the rest of the repository. Layer
packages inside a feature stay; the top-level boundary becomes the business capability.

## 2. Scope

### In scope

- Backend package moves in `backend-springboot/src/main/java/com/ielts/speaking/**` and matching
  test packages.
- Frontend feature moves in `frontend/src/**` and import updates.
- Documentation updates: `ARCHITECTURE.md`, `GUIDELINE.md`, `WORK_LOG.md` and the layout section of
  `AGENTS.md`.
- A dependency-direction check used during review.

### Out of scope (must not change)

- HTTP paths, methods, request/response JSON, status codes and error messages.
- Authentication, JWT, refresh rotation, roles or security configuration behavior.
- Quota rules, payment/order state machines, webhook verification, grading prompts, worker callback
  contract, Redis keys and SQS/Redis message shape.
- Database schema, Flyway files (they must remain byte-identical), JPA entity mappings and table
  names.
- UI copy, visual design, routes, navigation or user-visible behavior.
- Dependency upgrades, Spring Boot version changes, or "while I am here" logic cleanups.

Moving code must be mechanical: change `package`/`import` lines only, plus file locations.

## 3. Backend target tree

Feature-first, layer-second. Comments describe ownership.

```text
backend-springboot/src/main/java/com/ielts/speaking/
├── SpeakingGraderApplication.java
├── shared/
│   ├── config/
│   │   ├── OpenApiConfig.java
│   │   └── S3Config.java
│   └── security/
│       ├── SecurityConfig.java
│       ├── JwtAuthenticationFilter.java
│       └── JwtService.java
├── identity/                              # the user record and roles only
│   ├── entity/
│   │   ├── User.java
│   │   └── UserRole.java
│   └── repository/
│       └── UserRepository.java
├── auth/                                  # Google login and token issuance
│   ├── controller/
│   │   └── AuthController.java
│   ├── service/
│   │   └── GoogleAuthService.java
│   └── dto/
│       ├── GoogleAuthRequest.java
│       └── AuthTokenResponse.java
├── account/                               # "my account" read model
│   ├── controller/
│   │   └── AccountController.java
│   ├── service/
│   │   └── AccountService.java
│   └── dto/
│       ├── AccountResponse.java
│       └── AccountQuotaDto.java
├── quota/                                 # daily usage counters and atomic deductions
│   ├── entity/
│   │   ├── DailyUsageQuota.java
│   │   └── QuotaSource.java
│   └── repository/
│       └── QuotaRepository.java
├── billing/                               # packages, orders, payment webhooks and plan queue
│   ├── controller/
│   │   ├── PaymentController.java
│   │   └── PaymentWebhookController.java
│   ├── service/
│   │   ├── PaymentService.java
│   │   ├── PlanQueueService.java
│   │   └── DiscountService.java
│   ├── scheduler/
│   │   └── PlanQueueScheduler.java
│   ├── security/
│   │   └── PayOsSignatureVerifier.java
│   ├── entity/
│   │   ├── PaymentOrder.java
│   │   ├── PaymentStatus.java
│   │   ├── PlanType.java
│   │   ├── PlanQueueStatus.java
│   │   ├── SubscriptionPackage.java
│   │   ├── UserPlanQueue.java
│   │   ├── Discount.java
│   │   └── DiscountType.java
│   ├── repository/
│   │   ├── PaymentOrderRepository.java
│   │   ├── UserPlanQueueRepository.java
│   │   └── DiscountRepository.java
│   └── dto/
│       ├── OrderCreateResponse.java
│       ├── OrderStatusResponse.java
│       ├── PackageResponse.java
│       ├── PaymentHistoryItem.java
│       ├── PlanQueueItemDto.java
│       ├── ActivePlanDto.java
│       ├── DiscountRequest.java
│       └── DiscountResponse.java
├── admin/                                 # admin-only user and discount actions
│   ├── controller/
│   │   ├── AdminController.java
│   │   └── AdminDiscountController.java
│   └── dto/
│       └── AdminUserBanResponse.java
├── speaking/                              # submissions, grading callback, pronunciation check
│   ├── controller/
│   │   ├── SpeakingController.java
│   │   └── InternalCallbackController.java
│   ├── service/
│   │   ├── SpeakingSubmissionService.java
│   │   ├── AudioDurationService.java
│   │   ├── InternalCallbackService.java
│   │   └── PronunciationCheckService.java
│   ├── entity/
│   │   ├── SpeakingSubmission.java
│   │   └── SubmissionStatus.java
│   ├── repository/
│   │   └── SpeakingSubmissionRepository.java
│   └── dto/
│       ├── JobStatusResponse.java
│       ├── SubmitAudioResponse.java
│       ├── IpaResponse.java
│       ├── PronunciationSubmitResponse.java
│       └── PronunciationHistoryItem.java
├── roleplay/                              # legacy stateless AI chat runtime
│   ├── controller/
│   │   └── RoleplayController.java
│   ├── service/
│   │   ├── RoleplayService.java
│   │   ├── RoleplayAiClient.java
│   │   ├── DeepSeekRoleplayClient.java
│   │   ├── RoleplayQuotaService.java
│   │   ├── RoleplayScenarioCatalog.java
│   │   └── RoleplayScenario.java
│   └── dto/
│       ├── RoleplayMessageDto.java
│       ├── RoleplayReplyResponse.java
│       ├── RoleplayRequest.java
│       └── RoleplayScenarioResponse.java
└── learner/                               # ALREADY feature-first (H1a) — unchanged
    ├── profile/{controller,service,repository,entity,dto}
    ├── vocabulary/{controller,service,repository,entity,dto}
    ├── mock/{controller,service,repository,entity,dto}
    ├── roleplay/{controller,service,repository,entity,dto}
    ├── events/{controller,service,repository,entity,dto}
    └── importer/{controller,service,dto}
```

### 3.1 How the two roleplay modules fit

There are intentionally still two modules, because they are two responsibilities:

| Module | Route surface | Responsibility |
| --- | --- | --- |
| `roleplay` | `/api/v1/roleplay/scenarios`, `/api/v1/roleplay/reply` | Stateless live conversation: scenario catalog, DeepSeek reply, roleplay quota. |
| `learner.roleplay` | `/api/v1/learner/roleplay/sessions/**` | Durable, text-only transcript storage. No AI call and no quota. |

The frontend calls the runtime for a reply and the learner module to persist successful turns. The
refactor only moves the runtime classes; it does not merge the two controllers or alter either
contract.

### 3.2 Backend package rules

1. A feature owns its controller, service, repository, entity and dto packages. A feature may have
   fewer of these (for example `admin` has no repository).
2. Controllers expose HTTP and delegate to services in the same feature.
3. A feature may import another feature's **service** or **dto**, never another feature's
   controller, repository or entity. Shared infrastructure belongs in `shared`.
4. `shared` must not import any feature.
5. A feature may not be imported by a lower-level feature in a way that creates a cycle. The
   approved dependency graph is below.
6. Repository interfaces stay where their entity lives. `identity` owns `User`, so both `billing`
   and `account` read users through `identity`, not the other way around.

### 3.3 Dependency graph after the move

Derived from the current imports and corrected for one existing cycle:

```text
auth      -> identity
account   -> billing, identity, quota
billing   -> identity
admin     -> billing, identity
roleplay  -> identity, quota
speaking  -> billing, identity, quota
learner   -> (self-contained today)
shared    -> (no feature imports)
```

**Cycle removed:** `PlanQueueService` (billing) currently returns `ActivePlanDto` and
`PlanQueueItemDto`, while `AccountService` (account) calls `PlanQueueService`. Because those DTOs
were in the global `dto` package, a naive move would have put them in `account` and created
`billing -> account -> billing`. This proposal assigns both DTOs to `billing/dto`; `account`
therefore depends on `billing` one way only. `PaymentService` also uses `PlanQueueItemDto`, so this
is also the natural owner.

`speaking -> billing` is real today (`SpeakingSubmissionService` uses package/pricing data for
entitlements). It is unchanged by this refactor.

### 3.4 Tests mirror the main packages

Unit tests move with the class they test. No test logic changes.

```text
backend-springboot/src/test/java/com/ielts/speaking/
├── account/service/AccountServiceTest.java
├── billing/service/PaymentServiceTest.java
├── billing/security/PayOsSignatureVerifierTest.java
├── shared/security/JwtServiceTest.java
├── speaking/service/InternalCallbackServiceTest.java
├── roleplay/service/
│   ├── DeepSeekRoleplayClientTest.java
│   ├── RoleplayQuotaServiceTest.java
│   ├── RoleplayScenarioCatalogTest.java
│   └── RoleplayServiceTest.java
└── learner/** (unchanged — H1a tests)
```

### 3.5 Class-to-feature mapping (complete)

| Current class | Target |
| --- | --- |
| `OpenApiConfig`, `S3Config` | `shared.config` |
| `SecurityConfig`, `JwtAuthenticationFilter`, `JwtService` | `shared.security` |
| `User`, `UserRole`, `UserRepository` | `identity` |
| `AuthController`, `GoogleAuthService`, `GoogleAuthRequest`, `AuthTokenResponse` | `auth` |
| `AccountController`, `AccountService`, `AccountResponse`, `AccountQuotaDto` | `account` |
| `DailyUsageQuota`, `QuotaSource`, `QuotaRepository` | `quota` |
| `PaymentController`, `PaymentWebhookController` | `billing.controller` |
| `PaymentService`, `PlanQueueService`, `DiscountService` | `billing.service` |
| `PlanQueueScheduler` | `billing.scheduler` |
| `PayOsSignatureVerifier` | `billing.security` |
| `PaymentOrder`, `PaymentStatus`, `PlanType`, `PlanQueueStatus`, `SubscriptionPackage`, `UserPlanQueue`, `Discount`, `DiscountType` | `billing.entity` |
| `PaymentOrderRepository`, `UserPlanQueueRepository`, `DiscountRepository` | `billing.repository` |
| `OrderCreateResponse`, `OrderStatusResponse`, `PackageResponse`, `PaymentHistoryItem`, `PlanQueueItemDto`, `ActivePlanDto`, `DiscountRequest`, `DiscountResponse` | `billing.dto` |
| `AdminController`, `AdminDiscountController`, `AdminUserBanResponse` | `admin` |
| `SpeakingController`, `InternalCallbackController` | `speaking.controller` |
| `SpeakingSubmissionService`, `AudioDurationService`, `InternalCallbackService`, `PronunciationCheckService` | `speaking.service` |
| `SpeakingSubmission`, `SubmissionStatus` | `speaking.entity` |
| `SpeakingSubmissionRepository` | `speaking.repository` |
| `JobStatusResponse`, `SubmitAudioResponse`, `IpaResponse`, `PronunciationSubmitResponse`, `PronunciationHistoryItem` | `speaking.dto` |
| `RoleplayController` | `roleplay.controller` |
| `RoleplayService`, `RoleplayAiClient`, `DeepSeekRoleplayClient`, `RoleplayQuotaService`, `RoleplayScenarioCatalog`, `RoleplayScenario` | `roleplay.service` |
| `RoleplayMessageDto`, `RoleplayReplyResponse`, `RoleplayRequest`, `RoleplayScenarioResponse` | `roleplay.dto` |
| `learner.*` | unchanged |

## 4. Frontend target tree

The URL structure stays in `src/app` because Next.js requires route files there. Each route file
becomes a thin entry that re-exports the feature's page component; screens, components, hooks,
API calls and domain helpers live under `src/features/<feature>`. `src/shared` holds only code used
by two or more features or by the app shell.

```text
frontend/src/
├── app/                                   # routes only; URLs unchanged
│   ├── layout.tsx                         # imports providers from features/shared
│   ├── page.tsx                           # re-exports features/landing
│   ├── login/page.tsx                     # re-exports features/auth
│   └── (app)/
│       ├── layout.tsx                     # AppShell from shared/layout
│       ├── account/page.tsx
│       ├── admin/discounts/page.tsx
│       ├── checkout/[orderCode]/page.tsx
│       ├── dashboard/page.tsx
│       ├── flashcard/page.tsx
│       ├── history/page.tsx
│       ├── mock/page.tsx
│       ├── mock/run/page.tsx
│       ├── mock/result/[id]/page.tsx
│       ├── payments/page.tsx
│       ├── practice/page.tsx
│       ├── pricing/page.tsx
│       ├── roleplay/page.tsx
│       └── vocab/page.tsx
├── features/
│   ├── landing/
│   ├── auth/
│   │   ├── AuthProvider.tsx               # from lib/auth.tsx
│   │   ├── api.ts                         # login / logout / me subset
│   │   └── components/{LoginPage,GoogleSignIn}.tsx
│   ├── dashboard/
│   │   ├── components/DashboardPage.tsx
│   │   └── api.ts
│   ├── practice/
│   │   ├── components/PracticePage.tsx
│   │   ├── lib/{forecast,questions}.ts
│   │   └── api.ts
│   ├── speaking/
│   │   ├── components/{Recorder,ResultPanel,GradingWait,SavePhrasePopover}.tsx
│   │   └── api.ts
│   ├── history/
│   │   └── components/HistoryPage.tsx
│   ├── roleplay/
│   │   ├── components/{RoleplayPage,RoleplayCallRoom}.tsx
│   │   ├── lib/{roleplay,useLocalCamera}.ts
│   │   └── api.ts
│   ├── mock/
│   │   ├── components/{MockPage,MockRunPage,MockResultPage}.tsx
│   │   ├── lib/mock.ts
│   │   └── api.ts
│   ├── vocabulary/
│   │   ├── components/{VocabPage,PronunciationModal}.tsx
│   │   └── lib/vocab.ts
│   ├── flashcard/
│   │   ├── components/FlashcardPage.tsx
│   │   └── lib/{flashcard,grammar}.ts
│   ├── billing/
│   │   ├── components/{CheckoutPage,PaymentsPage,PricingPage}.tsx
│   │   └── api.ts
│   ├── account/
│   │   └── components/AccountPage.tsx
│   ├── admin/
│   │   ├── components/DiscountsPage.tsx
│   │   └── api.ts
│   └── learner/                            # H1a sync module; already feature-first
├── shared/
│   ├── ui/{ui,Icons,EnglaVoxMascot,EnglaVoxCoreMascot}.tsx
│   ├── theme/{ThemeProvider,ThemeToggle}.tsx
│   ├── layout/AppShell.tsx
│   ├── api/{client,query}.ts(x)            # token, apiFetch, refresh, React Query provider
│   ├── hooks/useHistoryLayer.ts
│   ├── lib/stats.ts
│   └── types.ts
├── components/                             # removed after migration
└── lib/                                    # removed after migration
```

### 4.1 Frontend mapping

| Current file | Target |
| --- | --- |
| `lib/auth.tsx` | `features/auth/AuthProvider.tsx` |
| `components/GoogleSignIn.tsx`, `app/login/page.tsx` | `features/auth` |
| `app/page.tsx` | `features/landing` |
| `app/(app)/dashboard/page.tsx`, `lib/stats.ts` usage | `features/dashboard`, `shared/lib/stats.ts` |
| `components/Recorder.tsx`, `ResultPanel.tsx`, `GradingWait.tsx`, `SavePhrasePopover.tsx` | `features/speaking/components` |
| `app/(app)/practice/page.tsx`, `lib/forecast.ts`, `lib/questions.ts` | `features/practice` |
| `app/(app)/history/page.tsx` | `features/history` |
| `app/(app)/roleplay/page.tsx`, `components/RoleplayCallRoom.tsx`, `lib/roleplay.ts`, `lib/useLocalCamera.ts` | `features/roleplay` |
| `app/(app)/mock/**`, `lib/mock.ts` | `features/mock` |
| `app/(app)/vocab/page.tsx`, `components/PronunciationModal.tsx`, `lib/vocab.ts` | `features/vocabulary` |
| `app/(app)/flashcard/page.tsx`, `lib/flashcard.ts`, `lib/grammar.ts` | `features/flashcard` |
| `app/(app)/pricing`, `payments`, `checkout/[orderCode]` | `features/billing` |
| `app/(app)/account/page.tsx` | `features/account` |
| `app/(app)/admin/discounts/page.tsx` | `features/admin` |
| `components/ui.tsx`, `Icons.tsx`, both mascots | `shared/ui` |
| `components/ThemeToggle.tsx`, `lib/theme.tsx` | `shared/theme` |
| `components/AppShell.tsx` | `shared/layout` |
| `lib/useHistoryLayer.ts` | `shared/hooks` |
| `lib/query.tsx` and the token/refresh part of `lib/api.ts` | `shared/api` |
| `lib/types.ts` | `shared/types.ts` (initially moved whole; may be split later) |

### 4.2 Frontend dependency rules

- `app` may import `features` and `shared`; it contains no business logic.
- A feature may import `shared` and the public surface of another feature. Cross-feature imports
  are limited to the edges already present today:
  - `practice`, `history`, `mock` → `speaking` (result rendering, recorder, grading wait).
  - `speaking` → `vocabulary` (save phrase) and `learner` (SRS/sync).
  - `flashcard`, `vocabulary` → `learner`.
  - `auth`, `account`, `billing`, `dashboard`, `roleplay`, `admin` → `learner` where sync applies.
- `shared` must not import a feature.
- Route URLs, page titles, loading gates and query keys do not change.

### 4.3 API client split

`lib/api.ts` currently mixes the token/refresh client with every endpoint. It will be split into:

- `shared/api/client.ts`: `API_BASE`, access token state, `ApiError`, `apiFetch`, `silentRefresh`,
  auth-lost hook and token setters. No feature imports.
- Feature `api.ts` files: the endpoint functions for that feature, imported from the shared client.
- `lib/types.ts` starts in `shared/types.ts`; endpoint types may move next to their feature later.

This is the riskiest frontend step because every call site imports from `@/lib/api`. It is done in
its own PR, with `tsc --noEmit`, production build and the full audit re-run before the next feature
moves. If the owner prefers a smaller diff, the split can be deferred while still moving files; the
target tree recommends doing it once, not incrementally.

## 5. Migration plan (small PRs, each independently revertible)

Each phase is its own branch and PR. No phase mixes functional changes with moves. A phase is
finished and verified before the next starts.

### Phase 0 — Approval (this document)

Owner reviews the tree, dependency graph and phase order. **No file moves and no code until
approval.** Any name changes requested here are cheaper than after moves.

### Phase 1 — Backend low-coupling features

Move `roleplay`, `speaking` and `admin` with their tests. Imports to still-unmoved classes point at
their current packages until Phase 2. No behavior change.

Verification: `mvn test` (currently 81 tests), package, restart, authenticated smoke of
`/api/v1/roleplay/scenarios` and `/api/v1/speaking/history`; check no bean/scan errors.

### Phase 2 — Backend identity, quota, billing, account, auth, shared

Move `identity`, `quota`, `billing`, `account`, `auth` and `shared/config`, `shared/security`.
Assign `PlanQueue*` and `ActivePlanDto` to `billing` to remove the `billing ↔ account` cycle.
Update Phase 1 imports. Flyway files remain untouched.

Verification: `mvn test`, package, restart; smoke login/refresh, account, packages, order creation
without payment, admin ban read path. Confirm the dependency graph with the import check.

### Phase 3 — Frontend shared foundation

Create `shared/ui`, `shared/theme`, `shared/layout`, `shared/hooks`, `shared/api`,
`shared/types`; move the AuthProvider to `features/auth`; split `lib/api.ts` into the shared client
plus feature endpoint modules. Routes still render the existing pages.

Verification: `tsc --noEmit`, production build, smoke 25/25, audit 96/96 (desktop/mobile,
light/dark, 0 console errors), plus a targeted login/refresh/route-navigation check.

### Phase 4 — Frontend features (one PR per batch)

- 4a: `landing`, `auth`, `dashboard`.
- 4b: `speaking`, `practice`, `history`.
- 4c: `vocabulary`, `flashcard`.
- 4d: `roleplay`, `mock`.
- 4e: `billing`, `account`, `admin`.

Each batch moves page content into `features/<feature>/components`, moves its components/libs,
turns the route file into a thin re-export, and updates imports. URLs and UI unchanged.

Verification per batch: `tsc`, build, the audit routes for that batch plus smoke; final batch runs
the full audit 96/96. Screenshots are compared against the pre-refactor audit set.

### Phase 5 — Cleanup and guardrails

- Remove empty `components/` and `lib/` directories; delete re-export shims if any are introduced.
- Update `ARCHITECTURE.md`, `GUIDELINE.md`, `WORK_LOG.md` and the `AGENTS.md` repository-layout
  section; add the approved feature-first rule to the guideline.
- Add a lightweight script (or test) that fails on forbidden feature-to-feature imports and on
  `shared -> feature` imports. It checks imports only; it does not alter runtime.
- Recommended follow-up (separate PR, not required for the structural refactor): move the direct
  repository reads in `SpeakingController` and `AdminController` into their services so controllers
  never access repositories. Same queries and responses; covered by tests.

### Phase 6 (optional) — Controller layering cleanup

`SpeakingController` currently reads `SpeakingSubmissionRepository` directly and `AdminController`
reads `UserRepository` and `StringRedisTemplate` directly. Move those queries into
`SpeakingSubmissionService` and an admin service. This removes the last layering violations. It is
kept separate because it touches logic inside methods, not just package lines.

## 6. Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Package-private access breaks after moving | Search for non-public classes/members used across packages before each move; the current classes are public. Compile immediately. |
| Spring component/entity/repository scanning misses moved classes | Keep `SpeakingGraderApplication` at `com.ielts.speaking`; it scans all subpackages. Verify startup and `/v3/api-docs` after each backend PR. |
| Circular feature dependency | Use the approved graph; do not move `PlanQueue*`/`ActivePlanDto` to `account`. Run the import check in review. |
| Hidden behavior change | Mechanical moves only; no signature, annotation, query, prompt or path edits. Diff review must show only package/import/location changes. |
| Frontend import breakage | Do API client and shared moves before feature moves; `tsc --noEmit` and production build gate every PR. |
| H1a regression | Do not touch `learner/**`; backend learner tests and learner API/browser E2E are rerun after Phase 2. |
| Git history readability | Use `git mv` so file history follows; avoid delete+add. |
| Large review surface | One phase per PR; Phase 4 split into batches; update imports in the same PR as the move. |

## 7. Verification summary

- Backend: `mvn test` (81 tests today), clean package and restart after Phase 1/2; verify `/v3/api-docs`
  and a representative authenticated endpoint per feature.
- Frontend: `tsc --noEmit`, `npm run build`, smoke 25/25, audit 96/96 with 0 warnings, exceptions
  and console errors; audit again after the final frontend phase.
- Parity: no visible change. Compare before/after screenshots for the audited routes.
- Repo: `git diff --check`, no secrets, no `target/` or `.next/` artifacts committed, Flyway files
  unchanged (`git diff --exit-code -- backend-springboot/src/main/resources/db/migration`).
- Tests and fixtures: any data created during verification is removed; the free test user's quota
  rows are restored to their pre-run state.

## 8. Decisions recorded from the owner

1. Approve the backend tree and the placement of `PlanQueue*` / `ActivePlanDto` in `billing` (this
   is what breaks the account/billing cycle).
2. Approve the frontend tree, including thin route files that re-export a feature page.
3. Approve splitting `lib/api.ts` into `shared/api/client.ts` plus per-feature `api.ts` modules.
4. Approve the phase order (backend 1 → 2, frontend shared 3, feature batches 4a–4e, cleanup 5).
5. The optional controller layering cleanup (Phase 6) was deferred; it is not part of the approved
   structural phases.

The owner approved this proposal as written on 2027-01-01. Phase 6 remains optional and deferred.
H1b mockups in `mockups/` are a separate approval and are not covered by this approval.

## 9. Implementation notes (post-approval)

All backend and frontend phases are complete. Two class-location adjustments were required during
implementation to satisfy the shared boundary and remove the identity/billing cycle:

- `UserRole` moved from `identity.entity` to `shared.security` (the `User` entity and the security
  classes both use it).
- `PlanType` moved from `billing.entity` to `identity.entity` (it is a user attribute used by
  billing, speaking and roleplay).

The final tree, rules and guardrail (`scripts/check-architecture.mjs`) are summarized in
`ARCHITECTURE.md` section F and `GUIDELINE.md`. The guardrail enforces feature-level edges,
shared/app boundaries and cross-feature controller isolation. It does not yet enforce the rule
that cross-feature imports are limited to service/dto: several features still import
identity/quota/billing entities and repositories as they did before the refactor. Tightening that
is a follow-up along with the deferred optional controller-layering cleanup (Phase 6).
