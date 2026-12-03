import http from 'node:http';
import { readFileSync } from 'node:fs';
import { db, moveApplication, stages } from './database.js';
import { detail, inbox, layout } from './views.js';

const css = readFileSync(new URL('./style.css', import.meta.url));
const port = Number(process.env.PORT || 3000);
const server = http.createServer(async (req, res) => {
  function send(status, body, type = 'text/html; charset=utf-8') {
    res.writeHead(status, {'Content-Type': type, 'X-Content-Type-Options':'nosniff', 'Cache-Control':'no-store'});
    res.end(body);
  }
  const errorPage = (code, message) => send(code, layout(message, `<h1>${message}</h1><a href="/">Back to applications</a>`));
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/style.css') return send(200, css, 'text/css; charset=utf-8');
    const filters = {
      q: (url.searchParams.get('q') || '').trim(),
      job: url.searchParams.get('job') || '',
      stage: url.searchParams.get('stage') || ''
    };
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
    const query = params.size ? '?' + params : '';
    if (req.method === 'GET' && url.pathname === '/') {
      const {q, job, stage} = filters;
      const rows = db.prepare(`
        SELECT a.id,a.name,a.email,a.stage,a.submitted_at,j.title FROM applications a JOIN jobs j ON j.id=a.job_id
        WHERE (instr(lower(a.name),lower(?)) OR instr(lower(a.email),lower(?)))
        AND (?='' OR a.job_id=?) AND (?='' OR a.stage=?) ORDER BY a.submitted_at DESC,a.id DESC
      `).all(q,q,job,job,stage,stage);
      return send(200, inbox(rows, db.prepare('SELECT * FROM jobs ORDER BY title').all(), filters, db.prepare('SELECT count(*) AS n FROM applications').get().n, query));
    }
    const match = /^\/applications\/(\d+)(?:\/(resume|stage))?$/.exec(url.pathname);
    if (!match) return errorPage(404, 'Page not found');
    const [, id, action] = match;
    const fetchDetail = () => db.prepare(`SELECT a.id,a.name,a.email,a.phone,a.resume_name,a.cover_letter,
      a.submitted_at,a.stage,a.revision,j.title FROM applications a JOIN jobs j ON a.job_id=j.id WHERE a.id=?`).get(id);
    const history = () => db.prepare('SELECT * FROM stage_history WHERE application_id=? ORDER BY id DESC').all(id);
    if (req.method === 'GET' && (!action || action === 'resume')) {
      if (action === 'resume') {
        const file = db.prepare('SELECT resume_name,resume_bytes,resume_type FROM applications WHERE id=?').get(id);
        if (!file) return errorPage(404,'Application not found');
        const inline = ['application/pdf','text/plain'].includes(file.resume_type);
        const disposition = inline ? 'inline' : 'attachment';
        res.setHeader('Content-Disposition', disposition + "; filename*=UTF-8''" + encodeURIComponent(file.resume_name));
        const type = file.resume_type === 'text/plain' ? 'text/plain; charset=utf-8' : file.resume_type;
        return send(200, Buffer.from(file.resume_bytes), type);
      }
      const a = fetchDetail();
      if (!a) return errorPage(404,'Application not found');
      return send(200, detail(a, history(), query, url.searchParams.get('saved') === String(a.revision) ? 'saved' : ''));
    }
    if (action !== 'stage' || req.method !== 'POST') return errorPage(405,'Method not allowed');
    if (req.headers.origin && req.headers.origin !== 'http://' + req.headers.host) return errorPage(403,'Origin rejected');
    if (req.headers['content-type']?.split(';')[0] !== 'application/x-www-form-urlencoded') return errorPage(415,'Unsupported form format');
    let body = '';
    for await (const chunk of req) {
      body += chunk.toString();
      if (body.length > 2048) return errorPage(413,'Form too large');
    }
    const form = new URLSearchParams(body);
    const stage = form.get('stage');
    if (!stages.includes(stage) || !/^\d+$/.test(form.get('revision') ?? '')) return errorPage(400,'Invalid stage update');
    const status = moveApplication(id, stage, Number(form.get('revision')));
    if (status === 404) return errorPage(404,'Application not found');
    if (status === 409) return send(409, detail(fetchDetail(), history(), query, 'conflict'));
    const saved = fetchDetail();
    params.set('saved', String(saved.revision));
    res.writeHead(303, { Location: '/applications/' + id + '?' + params });
    res.end();
  } catch (error) {
    console.error(error);
    errorPage(500, 'Unable to complete request');
  }
});
server.listen(port, '127.0.0.1', () => console.log('Loagma Hiring running at http://127.0.0.1:' + server.address().port));
