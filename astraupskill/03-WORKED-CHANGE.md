# Worked change: atomic status compare-and-set

The before/after files are [`note-repository.ts.before`](snapshots/src-repositories-note-repository.ts.before) and [`note-repository.ts`](../src/repositories/note-repository.ts). The service passes the old status read from the accessible note, and `updateMany` returns the affected-row count. A zero count becomes `STATUS_CONFLICT` before the audit repository is called. The response path remains the same after a successful count. This preserves ww43's existing optimistic body-save vocabulary while teaching the smaller status-specific contract through actual production code and a focused regression.

Before the patch, the service called `updateStatus(noteId, nextStatus, db)`. The repository used `note.update({ where: { id: noteId } })`. That code was safe only when no concurrent writer existed. The service had already read `note.status`, but the old value was discarded before persistence. The patch preserves that observed value and passes it as `expectedStatus`.

The repository now performs:

```ts
return getDb(db).note.updateMany({
  where: { id: noteId, status: expectedStatus },
  data: { status, updatedAt: new Date() },
});
```

The service checks `statusUpdate.count` (`src/services/note-service.ts:428-433`). When the count is not exactly one it throws `STATUS_CONFLICT` with HTTP 409, so the transaction rolls back and the audit repository is never called. When the count is one, the existing `NOTE_STATUS_CHANGED` audit event is written and the existing accessible re-read builds the response. This keeps audit history truthful and retains the current UI contract.

The regression test (`tests/services/note-service.test.ts:67-83`) deliberately returns zero from the repository double and calls the real service builder. It asserts both the conflict and the exact expected-status argument. A useful follow-up is an integration test with two database clients: both read active, one updates, and the second receives zero affected rows. That test would validate PostgreSQL behavior; the unit test here validates service interpretation and call ordering. The before snapshots show the original repository and service, allowing review of the narrow diff. Do not widen this change into full versioning for status unless product requirements demand it; the status token is sufficient for the lifecycle write being protected.

This is a comparison of status values, not a complete version token. If another writer archives and then restores ACTIVE before this request writes, the predicate can match again. Body edits and permission changes also do not change this predicate. Those cases require a broader version or authorization design and remain outside the implemented fix.
