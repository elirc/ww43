# Verification record

Verification centers on [`note-repository.ts`](../src/repositories/note-repository.ts), [`note-service.ts`](../src/services/note-service.ts), and [`note-service.test.ts`](../tests/services/note-service.test.ts). Exact originals are retained in `astraupskill/snapshots`. The result JSON records the focused command and whether Vitest actually ran. Astra can extend this staged evidence with a two-client PostgreSQL test; the unit regression proves the production service interprets an affected-row miss before audit creation.

The staged ww43 change is limited to note status persistence and its service interpretation. Original files are preserved under `astraupskill/snapshots`: the note repository, note service, and focused service test. The repository now uses `updateMany` with `id` and expected prior status; the service checks the affected-row count and raises `STATUS_CONFLICT` before auditing when the count is zero. The regression test calls `buildNoteService` and verifies both error shape and repository arguments.

Run from this project root:

```text
npm test -- --run tests/services/note-service.test.ts
```

The executed portable checks are [`runtime-status.test.mjs`](../tests/runtime-status.test.mjs) and [`runtime-note-service.test.mjs`](../tests/runtime-note-service.test.mjs), run with Node VM modules and the project-local [`load-typescript.mjs`](../tests/helpers/load-typescript.mjs). They passed 5/5: the repository predicate includes the expected old status, a zero-row service update returns `STATUS_CONFLICT` without audit, a one-row update audits once and returns the detail DTO, an unchanged status is rejected without writes, and a denied actor never opens the transaction. Permission behavior is exercised with explicit service test doubles, not a live auth integration. The standard Vitest command remains unrun because isolated dependency installation was unavailable. These tests use explicit repository/database contracts and do not prove PostgreSQL's concurrent transaction behavior. Astra should add a configured integration race test when available. Reviewers should compare changed files with their before snapshots and inspect all updateStatus call sites before delivery. The JSON result records the Vitest limitation without lowering the evidence from the five executed VM cases, and the project-local helper keeps the runtime command portable for delivery review.

## Astra execution evidence

Astra independently ran the focused production-source suite: 5 tests passed, zero failed and zero skipped. Read the [captured output](evidence/astra-crud-b01-services.log) and [exact command and limits](evidence/results.json). Earlier check records remain preserved in the workspace.
