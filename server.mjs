import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeCopilot } from './copilot.mjs';
import { demoView, historyView } from './metrics.mjs';
import { plan } from './plan.mjs';
import { fields, InputError, openStore, validDate } from './store.mjs';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const history = JSON.parse(readFileSync(file('./data/history.json'), 'utf-8'));
const staticFiles = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
};

function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(payload));
}
async function body(req) {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new InputError('Send a JSON request.');
  let text = '';
  for await (const chunk of req) {
    text += chunk.toString();
    if (text.length > 35000) throw new InputError('Request is too large.');
  }
  try {
    const value = JSON.parse(text);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch { /* Report the input error below. */ }
  throw new InputError('Send a valid JSON object.');
}

export function createApp({ database = file('./.runtime/growth.sqlite'), apiKey = process.env.GEMINI_API_KEY ?? '',
  model = process.env.GEMINI_MODEL ?? 'gemini-3.1-flash-lite', fetcher } = {}) {
  const store = openStore(database);
  function getView(mode = 'demo', asOf, campaignId = 'all') {
    if (!['demo', 'historical'].includes(mode)) throw new InputError('Unknown view.');
    const date = asOf || (mode === 'demo' ? plan.demoAsOf : '2025-04-11');
    const event = history.event[0];
    if (!validDate(date) || (mode === 'historical' && (date < event.history_start || date > event.history_end)))
      throw new InputError('Choose a date within the selected data range.');
    const snapshot = mode === 'demo' ? store.snapshot() : null;
    const known = mode === 'historical' ? history.campaigns.map((c) => c.sponsor_campaign_id).concat('unattributed') : snapshot.campaigns.map((c) => c.id);
    if (campaignId !== 'all' && !known.includes(campaignId)) throw new InputError('Unknown campaign.');
    return mode === 'historical' ? historyView(history, date, campaignId) : demoView(snapshot, plan, date, campaignId);
  }
  const copilot = makeCopilot({ getView, saveTask: (row) => store.save('tasks', row), key: apiKey, model, fetcher });
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self'");
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = url.pathname;
      if (req.method === 'GET' && Object.hasOwn(staticFiles, pathname)) {
        const [name, type] = staticFiles[pathname];
        res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
        return res.end(readFileSync(file('./public/' + name)));
      }
      if (req.method === 'GET' && pathname === '/api/config') {
        return json(res, 200, { fields, liveCopilot: Boolean(apiKey), model: apiKey ? model : null,
          demoAsOf: plan.demoAsOf, historyAsOf: '2025-04-11', historicalRange: [history.event[0].history_start, history.event[0].history_end] });
      }
      if (req.method === 'GET' && pathname === '/api/view') {
        return json(res, 200, getView(url.searchParams.get('mode') || 'demo', url.searchParams.get('asOf'), url.searchParams.get('campaignId') || 'all'));
      }
      if (req.method === 'GET' && ['/api/source/sponsor', '/api/source/attendee'].includes(pathname)) {
        const name = pathname.endsWith('sponsor') ? 'Sponsor Dataset (1).xlsx' : 'Attendee Dataset.xlsx';
        res.writeHead(200, { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': 'attachment; filename="' + name + '"' });
        return res.end(readFileSync(file('./data/source/' + name)));
      }
      if (req.method === 'GET' && pathname === '/api/guides') return json(res, 200, history.guides);
      const match = pathname.match(/^\/api\/records\/(campaigns|opportunities|payments|tasks)(?:\/([A-Za-z0-9_-]+))?$/);
      if (match) {
        const [, collection, id] = match;
        if (req.method === 'GET' && id) {
          const record = store.get(collection, id);
          return json(res, record ? 200 : 404, record ?? { error: 'Record not found.' });
        }
        if ((req.method === 'PUT' && id) || (req.method === 'POST' && !id)) {
          return json(res, id ? 200 : 201, store.save(collection, await body(req), id));
        }
      }
      if (req.method === 'POST' && pathname === '/api/copilot') {
        const b = await body(req);
        if (typeof b.message !== 'string' || !b.message.trim() || b.message.length > 1800) throw new InputError('Enter a question of up to 1,800 characters.');
        const conversation = (Array.isArray(b.history) ? b.history.slice(-8) : [])
          .filter((h) => h && ['user', 'assistant'].includes(h.role) && typeof h.content === 'string')
          .map((h) => ({ role: h.role, content: h.content.slice(0, 2200) }));
        return json(res, 200, await copilot.answer({ mode: b.mode || 'demo', asOf: b.asOf || plan.demoAsOf,
          campaignId: b.campaignId || 'all', history: conversation, message: b.message.trim() }));
      }
      if (req.method === 'POST' && pathname === '/api/copilot/confirm') {
        const b = await body(req);
        if (typeof b.token !== 'string' || !b.edits || typeof b.edits !== 'object') throw new InputError('A task draft and confirmation are required.');
        try { return json(res, 201, copilot.confirm(b.token, b.edits)); }
        catch (e) { throw new InputError(e.message); }
      }
      return json(res, 404, { error: 'Page or record not found.' });
    } catch (error) {
      const expected = error instanceof InputError;
      return json(res, expected ? 400 : 500, { error: expected ? error.message : 'Unexpected application error.' });
    }
  });
  server.once('close', () => store.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4173);
  createApp({ database: process.env.GROWTH_DB }).listen(port, '127.0.0.1', () => {
    console.log('Sponsorship Growth Center at http://127.0.0.1:' + port);
  });
}
