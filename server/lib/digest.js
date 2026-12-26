const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const SALES_HEAD = 'sales-head@leaddesk.example';

// Return the previous calendar day in IST as an exact half-open UTC interval.
export function digestWindow(now = new Date()) {
  const istToday = new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const todayStartUtc = new Date(`${istToday}T00:00:00+05:30`);
  const start = new Date(todayStartUtc.getTime() - 24 * 60 * 60 * 1000);
  const end = todayStartUtc;
  const ymd = new Date(start.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  return { ymd, start, end };
}

export async function runDigest(db, mailer, now = new Date()) {
  const { ymd, start, end } = digestWindow(now);
  const leads = db
    .prepare('SELECT id, name, email, team, created_at FROM leads WHERE created_at >= ? AND created_at < ? ORDER BY created_at')
    .all(start.toISOString(), end.toISOString());

  const lines = leads.map((l) => `- ${l.name} (${l.email}), ${l.team}`);
  const body = leads.length ? `${leads.length} new leads on ${ymd}:\n${lines.join('\n')}` : `No new leads on ${ymd}.`;
  await mailer.send({ to: SALES_HEAD, subject: `Lead summary for ${ymd}`, body });

  return { date: ymd, count: leads.length, leads };
}
