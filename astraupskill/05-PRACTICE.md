# Practice exercises

Use note `note-1` with observed status `ACTIVE`, actor `adminSession`, and requested status `ARCHIVED`. In each answer, cite lines in [`note-service.ts`](../src/services/note-service.ts) (`updateStatus`, lines 388-459), [`note-repository.ts`](../src/repositories/note-repository.ts) (lines 234-244), and [`note-service.test.ts`](../tests/services/note-service.test.ts). The purpose is to separate authorization, stale state, and missing data rather than treating every failure as one generic conflict.

1. **Goal:** A note is read as `ACTIVE`, another writer archives it, and the first writer requests `ARCHIVED`. Predict the affected count, and explain why the requested next status alone cannot detect the race. **Check:** the `where` clause is `{ id, status: expectedStatus }`, and `expectedStatus` is `note.status` from the read (service lines 422-427). The row is now `ARCHIVED`, so the count is 0 and the service throws `409 STATUS_CONFLICT` (lines 428-433).

2. **Goal:** A viewer collaborator requests an archive. Find where the service derives access and where the request is rejected, and explain why compare-and-set must not replace the access check. **Check:** `getNoteAccessLevel` runs at lines 403-410, and `assertCanChangeStatus` throws `403 FORBIDDEN` at line 411 (`src/lib/auth/permissions.ts:94-98`). That happens before the transaction at line 421. Your answer should separate "may act" from "state is still current".

3. **Goal:** Write a test where `updateStatus` returns `{ count: 0 }`. **Check:** it asserts `STATUS_CONFLICT`, status 409, no audit call, and the arguments `("note-1", "ACTIVE", "ARCHIVED", tx)`, using the real `buildNoteService`. Compare with `tests/services/note-service.test.ts:67-83` and `tests/runtime-note-service.test.mjs` (the first case makes the audit double fail if it is called).

4. **Goal:** Write the success case: `updateStatus` returns `{ count: 1 }` and the second accessible read returns the archived note. **Check:** exactly one audit call, with metadata `{ from: "ACTIVE", to: "ARCHIVED" }` (service lines 440-443), and the returned DTO shows `ARCHIVED`. The second case in `runtime-note-service.test.mjs` is the reference.

5. **Goal:** Review a patch that calls `note.update` by ID after checking the old status in JavaScript. **Check:** your review explains that another transaction can commit between the read (line 393) and the write. Only a predicate inside the database `where` closes that window. The original `.before` snapshot under `snapshots/` is exactly this pattern.

6. **Goal:** Propose an integration test with two transactions, and say what it adds beyond unit coverage. **Check:** it uses two real PostgreSQL clients that both read `ACTIVE`. One commits first, and the other must see count 0 and leave one `NOTE_STATUS_CHANGED` row in total. Also name what it still would not catch: an `ACTIVE -> ARCHIVED -> ACTIVE` sequence between read and write (see `03-WORKED-CHANGE.md`).

Write predictions before running tests, so the result teaches rather than merely confirms. Suggested weighting: 40% trace accuracy, 30% invariant reasoning, 20% side-effect assertions, and 10% clear explanation of authorization versus concurrency.
