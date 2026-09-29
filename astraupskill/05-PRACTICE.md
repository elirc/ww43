# Practice exercises

Use note `note-1` with observed status `ACTIVE`, actor `adminSession`, and requested status `ARCHIVED`. Predict the repository arguments, affected count, audit calls, and response for a competing archive. Then repeat with an inaccessible collaborator and with a missing note. Name the real files [`note-service.ts`](../src/services/note-service.ts), [`note-repository.ts`](../src/repositories/note-repository.ts), and [`note-service.test.ts`](../tests/services/note-service.test.ts) in each answer. The purpose is to separate authorization, stale state, and missing data rather than treating every failure as one generic conflict.

Exercise 1, predict the count: a note is read as `ACTIVE`, another writer archives it, and the first writer requests `ARCHIVED`. The answer is zero because the conditional predicate expects active. Explain why the requested next status alone is insufficient to detect the race.

Exercise 2, trace authorization: a viewer collaborator requests an archive. Identify where the service derives access and where the request is rejected. Explain why the repository compare-and-set check must not replace the access check. A good answer distinguishes “may act” from “state is still current.”

Exercise 3, write a test that returns `{ count: 0 }` from `updateStatus`. Assert `STATUS_CONFLICT`, HTTP-style status 409, no audit call, and the exact arguments `(noteId, expectedOldStatus, nextStatus, transactionClient)`. Use the real `buildNoteService`.

Exercise 4, write the success fake returning `{ count: 1 }`, then return an updated note from the second accessible read. Assert the audit metadata contains `from` and `to`. Exercise 5, review a patch that calls `note.update` by ID and checks the old status in JavaScript before it. List why it remains racy. Exercise 6, propose an integration test with two transactions and explain what it adds beyond unit coverage. Grade 40% trace accuracy, 30% invariant reasoning, 20% side-effect assertions, and 10% clear explanation of authorization versus concurrency. Write predictions before running tests so the database result teaches rather than merely confirms.
