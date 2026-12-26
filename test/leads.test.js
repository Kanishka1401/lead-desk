import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('health check responds', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  await t.close();
});

test('enquiry form creates a lead and sends a thank-you email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'Test Person', email: 'test@mail.example', message: 'Hello' },
  });
  assert.equal(res.status, 201);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  await t.close();
});

test('enquiry form rejects a missing email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', { method: 'POST', body: { name: 'A', message: 'Hi' } });
  assert.equal(res.status, 400);
  await t.close();
});

test('admin can list leads', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  await t.request('/api/leads', { method: 'POST', body: { name: 'A', email: 'a@mail.example', message: 'Hi' } });
  const res = await t.request('/api/leads', { userId: 1 });
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 1);
  await t.close();
});


test('retries with the same submission id create one lead and one acknowledgement', async () => {
  const t = await startTestServer();
  const payload = { name: 'Retry Person', email: 'retry@mail.example', message: 'Hello', submission_id: 'mobile-retry-1' };
  const first = await t.request('/api/leads', { method: 'POST', body: payload });
  const retry = await t.request('/api/leads', { method: 'POST', body: payload });
  assert.equal(first.status, 201);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.duplicate, true);
  assert.equal(retry.body.id, first.body.id);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  await t.close();
});

test('members cannot read or add notes to leads outside their team', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 4, role: 'member', team: 'sales' });
  const lead = t.db.prepare(
    "INSERT INTO leads (name, email, message, team) VALUES ('Private', 'p@mail.example', 'Accounts only', 'accounts')",
  ).run();
  const detail = await t.request(`/api/leads/${lead.lastInsertRowid}`, { userId: 4 });
  const note = await t.request(`/api/leads/${lead.lastInsertRowid}/notes`, {
    method: 'POST', userId: 4, body: { text: 'Should not be allowed' },
  });
  assert.equal(detail.status, 404);
  assert.equal(note.status, 404);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM notes').get().n, 0);
  await t.close();
});

test('stats are calculated from persisted leads for the current IST day', async () => {
  const fixed = () => new Date('2026-12-26T04:00:00.000Z'); // 09:30 IST
  const t = await startTestServer({ clock: fixed });
  t.db.prepare("INSERT INTO leads (name, email, message, created_at) VALUES ('Today', 't@mail.example', 'Hi', '2026-12-25T19:00:00.000Z')").run();
  t.db.prepare("INSERT INTO leads (name, email, message, created_at) VALUES ('Yesterday', 'y@mail.example', 'Hi', '2026-12-25T18:29:59.000Z')").run();
  const res = await t.request('/api/stats');
  assert.equal(res.body.leadsToday, 1);
  await t.close();
});

test('managers see only leads belonging to their team', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 7, role: 'manager', team: 'sales' });
  t.db.prepare("INSERT INTO leads (name,email,message,team) VALUES ('Sales','s@mail.example','Hi','sales')").run();
  t.db.prepare("INSERT INTO leads (name,email,message,team) VALUES ('Accounts','a@mail.example','Hi','accounts')").run();
  const res = await t.request('/api/leads', { userId: 7 });
  assert.deepEqual(res.body.map((lead) => lead.name), ['Sales']);
  await t.close();
});
