import express from 'express';
import { createMailer } from './lib/mailer.js';
import { leadScope } from './lib/access.js';
import { runDigest } from './lib/digest.js';

const TEAMS = ['sales', 'accounts'];

export function createApp({ db, mailer = createMailer(db), clock = () => new Date() } = {}) {
  const app = express();
  app.use(express.json());

  function currentUser(req) {
    const id = Number(req.get('x-user-id'));
    if (!id) return null;
    return db.prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null;
  }

  function requireUser(req, res, next) {
    const user = currentUser(req);
    if (!user) return res.status(401).json({ error: 'Not signed in' });
    req.user = user;
    next();
  }

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.get('/api/users', (req, res) => {
    res.json(db.prepare('SELECT id, name, role, team FROM users ORDER BY id').all());
  });

  // Public enquiry form.
  app.post('/api/leads', async (req, res) => {
    const { name, email, phone, message, team, submission_id } = req.body ?? {};
    if (
      typeof name !== 'string' || !name.trim() ||
      typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof message !== 'string' || !message.trim()
    ) {
      return res.status(400).json({ error: 'Name, a valid email and a message are required' });
    }
    const leadTeam = TEAMS.includes(team) ? team : 'sales';

    const safeSubmissionId = typeof submission_id === 'string' && submission_id.trim()
      ? submission_id.trim().slice(0, 128)
      : null;

    // The partial unique index makes this atomic across concurrent Lambda instances.
    const inserted = db.prepare(`
      INSERT INTO leads (name, email, phone, message, team, submission_id)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(submission_id) WHERE submission_id IS NOT NULL AND submission_id <> ''
      DO NOTHING
      RETURNING id
    `).get(name.trim(), email.trim(), (typeof phone === 'string' && phone.trim()) || null, message.trim(), leadTeam, safeSubmissionId);

    if (!inserted) {
      const existing = db.prepare('SELECT id FROM leads WHERE submission_id = ?').get(safeSubmissionId);
      return res.status(200).json({ id: Number(existing.id), duplicate: true });
    }

    // Only the first accepted submission triggers an acknowledgement.
    await mailer.send({
      to: email.trim(),
      subject: 'Thanks for your enquiry',
      body: `Hi ${name.trim()}, thanks for getting in touch. Our ${leadTeam} team will reply shortly.`,
    });

    res.status(201).json({ id: Number(inserted.id), duplicate: false });
  });

  app.get('/api/stats', (req, res) => {
    // Compute IST midnight as a UTC instant; works across stateless instances.
    const now = clock();
    const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
    const date = istNow.toISOString().slice(0, 10);
    const start = new Date(`${date}T00:00:00+05:30`).toISOString();
    const end = new Date(`${date}T00:00:00+05:30`).getTime() + 86400000;
    const count = db.prepare(
      'SELECT COUNT(*) AS count FROM leads WHERE created_at >= ? AND created_at < ?',
    ).get(start, new Date(end).toISOString()).count;
    res.json({ leadsToday: count });
  });

  app.get('/api/leads', requireUser, (req, res) => {
    const scope = leadScope(req.user);
    const rows = db.prepare(`
      SELECT leads.*,
             owners.name AS owner_name,
             COUNT(notes.id) AS notes_count
      FROM leads
      LEFT JOIN users AS owners ON owners.id = leads.owner_id
      LEFT JOIN notes ON notes.lead_id = leads.id
      WHERE ${scope.where}
      GROUP BY leads.id
      ORDER BY leads.created_at DESC
    `).all(...scope.params);

    res.json(rows);
  });

  app.get('/api/leads/:id', requireUser, (req, res) => {
    const scope = leadScope(req.user);
    const lead = db.prepare(`SELECT * FROM leads WHERE id = ? AND (${scope.where})`)
      .get(Number(req.params.id), ...scope.params);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });

    const notes = db
      .prepare(
        `SELECT notes.id, COALESCE(notes.content, notes.body) AS text, notes.created_at, users.name AS author
         FROM notes JOIN users ON users.id = notes.author_id
         WHERE notes.lead_id = ? ORDER BY notes.created_at`,
      )
      .all(lead.id);

    res.json({ ...lead, notes });
  });

  app.post('/api/leads/:id/notes', requireUser, (req, res) => {
    const text = req.body?.text?.trim();
    if (!text) return res.status(400).json({ error: 'Note text is required' });
    const scope = leadScope(req.user);
    const lead = db.prepare(`SELECT id FROM leads WHERE id = ? AND (${scope.where})`)
      .get(Number(req.params.id), ...scope.params);
    if (!lead) return res.status(404).json({ error: 'Lead not found' });

    const result = db
      .prepare('INSERT INTO notes (lead_id, author_id, body, content) VALUES (?, ?, ?, ?)')
      .run(lead.id, req.user.id, text, text);
    res.status(201).json({ id: Number(result.lastInsertRowid) });
  });

  // Called by the scheduler every morning at 9:00 AM IST.
  app.post('/api/internal/digest', async (req, res) => {
    res.json(await runDigest(db, mailer, clock()));
  });

  return app;
}
