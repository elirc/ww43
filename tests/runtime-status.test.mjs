import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadTypeScript } from './helpers/load-typescript.mjs';
const mod = await loadTypeScript('src/repositories/note-repository.ts', { root: path.resolve('.'), stubs: { '@/lib/db/prisma': { prisma: {} } } });
test('note status update carries expected prior status to database', async () => {
  const updateMany = async (args) => { assert.equal(JSON.stringify(args.where), JSON.stringify({ id: 'n1', status: 'ACTIVE' })); return { count: 0 }; };
  const result = await mod.noteRepository.updateStatus('n1', 'ACTIVE', 'ARCHIVED', { note: { updateMany } });
  assert.equal(result.count, 0);
});
