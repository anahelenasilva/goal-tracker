# Plan: Daylog Auto-Execute (Send to Daylog)

## Based On
- structure.md (vertical slices)
- wiggly-honking-hummingbird.md (detailed implementation plan)

## Agent Assignments

### Slice 1: Daylog CORS Enablement
**Agent**: @coder
**Repo**: `/Users/anahelenadasilva/Desktop/dev/daylog-with-markdown-files/`
**TDD required**: Yes
**Steps**:
1. `pnpm add @fastify/cors`
2. Write config.test.ts (corsOrigin default + env override) → verify fail
3. Add `corsOrigin` to DaylogConfig + loadConfig → verify pass
4. Add CORS describe block to server.test.ts → verify fail
5. Import cors, register plugin, add OPTIONS early return in server.ts → verify pass
6. Update .env.example
7. Commit: `feat(daylog): add CORS support for cross-origin API access`

### Slice 2: Goal-tracker Structured Commands
**Agent**: @coder
**Repo**: `/Users/anahelenadasilva/Desktop/dev/goal-tracker-v2/frontend/`
**TDD required**: Yes
**Steps**:
1. Add buildDaylogCommands + buildTreadmillCommand tests to utils.test.ts → verify fail
2. Add DaylogCommand type, groupByExercise helper, new functions to utils.ts; refactor generateDaylogCommands → verify pass
3. Commit: `feat(goal-tracker): add DaylogCommand type and structured builders`

### Slice 3: Goal-tracker HTTP Client + Config
**Agent**: @coder
**Repo**: `/Users/anahelenadasilva/Desktop/dev/goal-tracker-v2/frontend/`
**TDD required**: Yes
**Steps**:
1. Write daylogApi.test.ts (logField, logExercise, executeDaylogCommands tests) → verify fail
2. Create daylogApi.ts with all functions → verify pass
3. Create/update .env.example with VITE_DAYLOG_API_URL + VITE_DAYLOG_API_TOKEN
4. Update local .env (not committed)
5. Commit: `feat(goal-tracker): add daylogApi HTTP client`

### Slice 4: Goal-tracker Send UI + Component Tests
**Agent**: @coder
**Repo**: `/Users/anahelenadasilva/Desktop/dev/goal-tracker-v2/frontend/`
**TDD required**: Yes (component tests)
**Steps**:
1. `pnpm add -D @testing-library/react jsdom`
2. Replace DaylogExportButton.tsx with Send-capable version
3. Write DaylogExportButton.test.tsx
4. Verify `tsc --noEmit` passes
5. Commit: `feat(goal-tracker): add Send to Daylog button to export modal`
6. Commit: `test(goal-tracker): add DaylogExportButton component tests`

### Slice 5: Full Verification
**Agent**: @verifier
**Steps**:
1. `pnpm vitest run` in goal-tracker frontend
2. `pnpm vitest run` in daylog
3. Report results

## Verification
**Reviewer**: @reviewer validates each slice against structure.md
**Verifier**: @verifier runs test suites after each slice

## Escalation Triggers
- CORS plugin conflicts with existing rate-limit → escalate to @architect
- @testing-library/react incompatible with React 19 → escalate to @architect
- generateDaylogCommands refactoring breaks existing tests → @coder fixes, if 3x fail escalate
