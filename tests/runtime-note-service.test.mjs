import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadTypeScript } from './helpers/load-typescript.mjs';

const appError = (message, statusCode, code) => Object.assign(new Error(message), { statusCode, code });
const mod = await loadTypeScript('src/services/note-service.ts', {
  root: path.resolve('.'),
  stubs: {
    '@prisma/client': {},
    '@/lib/db/prisma': { prisma: {} },
    '@/lib/http/app-error': { appError },
    '@/repositories/audit-log-repository': { auditLogRepository: {} },
    '@/repositories/note-repository': { noteRepository: {} },
    '@/repositories/user-repository': { userRepository: {} },
    '@/lib/auth/permissions': {
      assertCanChangeStatus: (access) => { if (!access.canArchive) throw appError('forbidden', 403, 'FORBIDDEN'); },
      assertCanEditNote: () => {}, assertCanManageSharing: () => {},
      getNoteAccessLevel: (session, note) => ({ canArchive: session.user.role === 'APP_ADMIN' || note.ownerId === session.user.id, permission: 'OWNER', isOwner: true, canEdit: true, canManageSharing: true, noteStatus: note.status }),
    },
  },
});

const session = { user: { id: 'owner-1', role: 'APP_ADMIN', name: 'Owner', email: 'owner@test' } };
const note = (status = 'ACTIVE') => ({ id: 'n1', title: 'Note', currentBody: 'Body', currentVersionNumber: 1, createdAt: new Date('2026-09-21T19:00:00Z'), updatedAt: new Date('2026-09-21T20:00:00Z'), lastEditedAt: new Date('2026-09-21T20:00:00Z'), status, ownerId: 'owner-1', owner: { id: 'owner-1', name: 'Owner', email: 'owner@test' }, collaborators: [{ id: 'c1', userId: 'owner-1', permission: 'OWNER', user: { id: 'owner-1', name: 'Owner', email: 'owner@test', role: 'APP_ADMIN' } }], revisions: [], });

test('status conflict suppresses audit when conditional update misses', async () => {
  const audit = { create: async () => assert.fail('audit must not run') };
  const repos = { findAccessibleById: async () => note(), updateStatus: async () => ({ count: 0 }) };
  const service = mod.buildNoteService({ prisma: { $transaction: async (fn) => fn({}) }, noteRepository: repos, userRepository: {}, auditLogRepository: audit });
  await assert.rejects(() => service.updateStatus(session, 'n1', 'ARCHIVED'), (error) => error.code === 'STATUS_CONFLICT' && error.statusCode === 409);
});

test('successful status transition audits once and returns detail', async () => {
  let audits = 0;
  const repos = { findAccessibleById: async () => note(audits ? 'ARCHIVED' : 'ACTIVE'), updateStatus: async (id, expected, next) => {
    assert.equal(id, 'n1'); assert.equal(expected, 'ACTIVE'); assert.equal(next, 'ARCHIVED');
    return { count: 1 };
  } };
  const service = mod.buildNoteService({ prisma: { $transaction: async (fn) => fn({}) }, noteRepository: repos, userRepository: {}, auditLogRepository: { create: async () => { audits++; } } });
  const result = await service.updateStatus(session, 'n1', 'ARCHIVED');
  assert.equal(result.status, 'ARCHIVED'); assert.equal(audits, 1);
});

test('unchanged status is rejected before persistence', async () => {
  const service = mod.buildNoteService({
    prisma: { $transaction: async () => assert.fail('transaction must not run') },
    noteRepository: { findAccessibleById: async () => note() }, userRepository: {},
    auditLogRepository: { create: async () => assert.fail('audit must not run') },
  });
  await assert.rejects(() => service.updateStatus(session, 'n1', 'ACTIVE'),
    (error) => error.code === 'INVALID_STATUS_TRANSITION');
});

test('permission rejection stops before the status transaction', async () => {
  const service = mod.buildNoteService({
    prisma: { $transaction: async () => assert.fail('transaction must not run') },
    noteRepository: { findAccessibleById: async () => ({ ...note(), ownerId: 'different-owner', collaborators: [] }) }, userRepository: {},
    auditLogRepository: { create: async () => assert.fail('audit must not run') },
  });
  await assert.rejects(() => service.updateStatus({ user: { id: 'viewer', role: 'MEMBER' } }, 'n1', 'ARCHIVED'),
    (error) => error.code === 'FORBIDDEN');
});
