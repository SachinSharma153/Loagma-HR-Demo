import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';

export const stages = ['Applied', 'In review', 'Interview', 'Offer', 'Hired', 'Declined'];
const file = process.env.LOAGMA_DB || 'data/hiring.sqlite';
mkdirSync(dirname(file), { recursive: true });
export const db = new DatabaseSync(file);
db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

export function transaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

transaction(() => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY, title TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY, job_id INTEGER NOT NULL REFERENCES jobs(id),
      name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL,
      resume_name TEXT NOT NULL, resume_bytes BLOB NOT NULL, resume_type TEXT NOT NULL, cover_letter TEXT,
      submitted_at TEXT NOT NULL, stage TEXT NOT NULL CHECK(stage IN (${stages.map(s => "'" + s + "'").join(',')})),
      revision INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS stage_history (
      id INTEGER PRIMARY KEY, application_id INTEGER NOT NULL REFERENCES applications(id),
      previous_stage TEXT, stage TEXT NOT NULL, actor TEXT NOT NULL, changed_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS history_application ON stage_history(application_id, id);
  `);
  const pdfName = 'mira.shah-resume.pdf';
  const samplePdf = () => readFileSync(new URL('./fixtures/' + pdfName, import.meta.url));
  if (db.prepare("SELECT 1 FROM pragma_table_info('applications') WHERE name='resume_text'").get()) {
    db.exec(`
      ALTER TABLE applications ADD COLUMN resume_bytes BLOB NOT NULL DEFAULT X'';
      ALTER TABLE applications ADD COLUMN resume_type TEXT NOT NULL DEFAULT 'text/plain';
      UPDATE applications SET resume_bytes=CAST(resume_text AS BLOB);
      ALTER TABLE applications DROP COLUMN resume_text;
    `);
    db.prepare(`UPDATE applications SET resume_name=?, resume_bytes=?, resume_type='application/pdf'
      WHERE email='mira.shah@example.com' AND resume_name='mira.shah-resume.txt' AND resume_bytes=?`)
      .run(pdfName, samplePdf(), Buffer.from('Mira Shah\n\nExperience\nBuilt a scheduling service used by 40 clinics.\n'));
  }
  if (db.prepare('SELECT id FROM jobs LIMIT 1').get()) return;
  const job = db.prepare('INSERT INTO jobs (title) VALUES (?)');
  job.run('Founding Engineer');
  job.run('Product Designer');
  const people = [
    ['Mira Shah', 1, 'Built a scheduling service used by 40 clinics.', 'I would love to bring my experience building reliable services to your founding team.'],
    ['Theo Park', 2, 'Designed accessible onboarding flows for a payments product.', null],
    ['Anika Rao', 1, 'Led a migration from batch processing to real-time analytics.', null],
    ['Noah Reed', 1, 'Developed inventory software for independent retailers.', 'I enjoy working closely with customers and owning features end to end.'],
    ['Iris Chen', 2, 'Created a user research program for a collaboration tool.', null],
    ['Zoya Malik', 1, 'Built a document search service for small teams.', null]
  ];
  const insert = db.prepare('INSERT INTO applications (job_id,name,email,phone,resume_name,resume_bytes,resume_type,cover_letter,submitted_at,stage) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (const [i, [name, jobId, experience, letter]] of people.entries()) {
    const submitted = new Date(Date.now() - (i + 1) * 86400000).toISOString();
    const slug = name.toLowerCase().replace(' ', '.');
    const id = insert.run(jobId, name, slug + '@example.com', '+1 202 555 010' + i,
      i === 0 ? pdfName : slug + '-resume.txt',
      i === 0 ? samplePdf() : Buffer.from(name + '\n\nExperience\n' + experience + '\n'),
      i === 0 ? 'application/pdf' : 'text/plain', letter, submitted, 'Applied').lastInsertRowid;
    addHistory(id, null, 'Applied', 'Application form', submitted);
    if ([1, 3, 4].includes(i)) {
      db.prepare("UPDATE applications SET stage='In review',revision=1 WHERE id=?").run(id);
      addHistory(id, 'Applied', 'In review', 'Hiring admin', new Date(Date.parse(submitted) + 3600000).toISOString());
    }
  }
});

function addHistory(id, from, to, actor, at) {
  db.prepare('INSERT INTO stage_history(application_id,previous_stage,stage,actor,changed_at) VALUES (?,?,?,?,?)').run(id, from, to, actor, at);
}

export function moveApplication(id, stage, revision) {
  return transaction(() => {
    const current = db.prepare('SELECT stage, revision FROM applications WHERE id=?').get(id);
    if (!current) return 404;
    if (current.stage === stage) return 200;
    if (revision !== current.revision) return 409;
    db.prepare('UPDATE applications SET stage=?,revision=revision+1 WHERE id=?').run(stage,id);
    addHistory(id, current.stage, stage, 'Hiring admin', new Date().toISOString());
    return 200;
  });
}
