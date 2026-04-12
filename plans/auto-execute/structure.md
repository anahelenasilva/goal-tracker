# Structure: Daylog Auto-Execute (Send to Daylog)

## Overview
Replace manual clipboard-based daylog export with one-click "Send to Daylog" that calls daylog's HTTP API (localhost:9847) directly. Two repos touched: daylog server gets CORS, goal-tracker gets API client + Send UI.

## Vertical Slices

### Slice 1: Daylog CORS Enablement
**Goal**: Daylog server accepts cross-origin requests from goal-tracker
**Files touched**:
- `daylog/package.json` (add @fastify/cors dep)
- `daylog/src/config/index.ts` (add corsOrigin field to DaylogConfig)
- `daylog/src/server.ts` (register CORS plugin, OPTIONS early return in auth hook)
- `daylog/src/__tests__/config.test.ts` (new — corsOrigin tests)
- `daylog/src/server.test.ts` (add CORS describe block)
- `daylog/.env.example` (add DAYLOG_CORS_ORIGIN)
**Testing checkpoint**: CORS headers present on OPTIONS and GET requests; existing tests still pass
**Estimated complexity**: Low

### Slice 2: Goal-tracker Structured Commands
**Goal**: Export workout data as typed DaylogCommand objects (not just strings)
**Files touched**:
- `frontend/src/workout/utils.ts` (add DaylogCommand type, groupByExercise helper, buildDaylogCommands, buildTreadmillCommand; refactor generateDaylogCommands)
- `frontend/src/workout/utils.test.ts` (add tests for new functions)
**Testing checkpoint**: buildDaylogCommands groups exercises correctly; buildTreadmillCommand handles null; existing generateDaylogCommands tests unchanged
**Estimated complexity**: Low

### Slice 3: Goal-tracker HTTP Client + Config
**Goal**: API client module that calls daylog endpoints with parallel execution and error tracking
**Files touched**:
- `frontend/src/workout/daylogApi.ts` (new — logField, logExercise, executeDaylogCommands)
- `frontend/src/workout/daylogApi.test.ts` (new — mocked fetch tests)
- `frontend/.env.example` (new or modified — VITE_DAYLOG_API_URL, VITE_DAYLOG_API_TOKEN)
- `frontend/.env` (local only — add vars, not committed)
**Testing checkpoint**: logField/logExercise call correct endpoints; executeDaylogCommands tracks partial failures; network errors handled
**Estimated complexity**: Medium

### Slice 4: Goal-tracker Send UI + Component Tests
**Goal**: DaylogExportButton has Send button alongside Copy; shows success/partial/error states
**Files touched**:
- `frontend/src/workout/components/DaylogExportButton.tsx` (add SendState machine, Send button, failure details, server-not-running hint)
- `frontend/src/workout/components/DaylogExportButton.test.tsx` (new — @testing-library/react component tests)
- `frontend/package.json` (add @testing-library/react, jsdom devDeps)
**Testing checkpoint**: Send button triggers API; shows "Sent!" on success; shows failure details on partial; disabled while sending
**Estimated complexity**: Medium

### Slice 5: Full Verification
**Goal**: Both test suites pass end-to-end
**Files touched**: None (verification only)
**Testing checkpoint**: `pnpm vitest run` passes in both repos; `tsc --noEmit` passes in goal-tracker
**Estimated complexity**: Low

## Testing Checkpoints
1. After Slice 1: `pnpm vitest run` in daylog passes with CORS tests
2. After Slice 2: `pnpm vitest run src/workout/utils.test.ts` passes with new builders
3. After Slice 3: `pnpm vitest run src/workout/daylogApi.test.ts` passes
4. After Slice 4: `pnpm vitest run` in frontend passes; `tsc --noEmit` passes
5. After Slice 5: Both full suites green

## Dependencies
- @fastify/cors (daylog) — new dep
- @testing-library/react, jsdom (goal-tracker) — new devDeps

## Open Questions
- None — plan is fully specified with exact code

## Cross-repo coordination
- Slice 1 (daylog) is independent — can run first
- Slices 2-4 (goal-tracker) are sequential within the repo
- Slice 5 validates both repos together
