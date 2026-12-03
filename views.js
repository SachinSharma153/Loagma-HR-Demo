import { stages } from './database.js';

const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const escape = value => String(value ?? '').replace(/[&<>"']/g, c => entities[c]);
const date = (value, time = false) => new Intl.DateTimeFormat('en-GB', { dateStyle:'medium', ...(time ? {timeStyle:'short'} : {}) }).format(new Date(value));
const badge = stage => `<span class="badge s${stages.indexOf(stage)}">${escape(stage)}</span>`;
const option = (v, label, selected) => `<option value="${escape(v)}" ${String(v) === selected ? 'selected' : ''}>${escape(label)}</option>`;
const initials = name => escape(name.split(/\s+/).map(w => w[0]).slice(0,2).join(''));

export function layout(title, content) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${escape(title)} · Loagma Hiring</title><link rel="stylesheet" href="/style.css"></head><body>
  <header><div class="bar"><a class="brand" href="/"><span class="mark" aria-hidden="true">L</span>Loagma</a><span class="workspace">Hiring workspace</span><span class="admin">Hiring admin</span></div></header>
  <main>${content}</main></body></html>`;
}

export function inbox(rows, jobs, filters, total, query) {
  const {q, job, stage} = filters;
  return layout('Applications', `<h1>Applications</h1><section class="panel">
    <form class="filters" method="get"><label>Search candidates<input type="search" name="q" placeholder="Name or email" value="${escape(q)}"></label>
    <label>Role<select name="job">${option('', 'All roles', job)}${jobs.map(j => option(j.id,j.title,job)).join('')}</select></label>
    <label>Stage<select name="stage">${option('', 'All stages', stage)}${stages.map(s => option(s,s,stage)).join('')}</select></label>
    <button>Apply filters</button>${q || job || stage ? '<a href="/">Clear</a>' : ''}</form>
    <div class="count">${rows.length} of ${total} applications</div>
    ${rows.length ? `<div class="scroll"><table aria-label="Applications"><thead><tr><th>Candidate</th><th>Role</th><th>Stage</th><th>Received</th></tr></thead><tbody>
    ${rows.map(r => `<tr><td><div class="candidate"><span class="avatar a${r.id%3}" aria-hidden="true">${initials(r.name)}</span><div><a href="/applications/${r.id}${escape(query)}">${escape(r.name)}</a><small>${escape(r.email)}</small></div></div></td>
    <td class="role-cell">${escape(r.title)}</td><td class="stage-cell">${badge(r.stage)}</td><td class="date-cell"><span class="mobile-label">Received </span>${date(r.submitted_at)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty"><h2>No matching applications</h2><a href="/">Clear filters</a></div>'}</section>`);
}

export function detail(a, history, query, feedback = '') {
  return layout(a.name, `<a class="back" href="/${escape(query)}">${query ? 'Back to filtered applications' : 'All applications'}</a><h1>${escape(a.name)}</h1><p class="subtitle">${escape(a.title)} · Received ${date(a.submitted_at)}</p>
    ${feedback === 'saved' ? '<p class="success" role="status">Stage saved.</p>' : ''}
    ${feedback === 'conflict' ? '<p role="alert" class="notice">Another review changed the stage. Check the latest history before updating.</p>' : ''}
    <div class="columns"><section class="panel card"><h2>Application details</h2><dl><dt>Email</dt><dd>${escape(a.email)}</dd><dt>Phone</dt><dd>${escape(a.phone)}</dd>
    <dt>Résumé</dt><dd><a href="/applications/${a.id}/resume">${escape(a.resume_name)}</a></dd><dt>Cover letter</dt><dd class="letter">${escape(a.cover_letter || 'No cover letter provided.')}</dd></dl></section>
    <section class="panel card"><div class="heading"><h2>Hiring stage</h2>${badge(a.stage)}</div>
    <form method="post" action="/applications/${a.id}/stage${escape(query)}"><input type="hidden" name="revision" value="${a.revision}">
    <label>Stage<select name="stage">${stages.map(s => option(s,s,a.stage)).join('')}</select></label><button>Save stage</button></form>
    <h2 class="history">Stage history</h2><ol>${history.map(h => `<li><strong>${h.previous_stage ? escape(h.previous_stage) + ' → ' : ''}${escape(h.stage)}</strong><small>${escape(h.actor)} · ${date(h.changed_at,true)}</small></li>`).join('')}</ol></section></div>`);
}
