import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { readFileSync, mkdtempSync } from 'node:fs';
import { unlink, rmdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { historyView, demoView, total } from '../metrics.mjs';
import { plan, score } from '../plan.mjs';
import { createSeed } from '../seed.mjs';
import { createApp } from '../server.mjs';

const raw = JSON.parse(readFileSync(new URL('../data/history.json', import.meta.url)));
const counts = (v) => v.report.funnel.map((s) => s.count);

test('workbook copies match source hashes and dated snapshots exclude later outcomes', () => {
  for (const [name, hash] of Object.entries(raw.sha256)) {
    assert.equal(createHash('sha256').update(readFileSync(new URL('../data/source/' + name, import.meta.url))).digest('hex'), hash);
  }
  assert.deepEqual([raw.duplicates.interactions, raw.duplicates.qualification, raw.duplicates.history], [3, 1, 2]);
  const early = historyView(raw, '2025-02-15');
  const middle = historyView(raw, '2025-03-15');
  const late = historyView(raw, '2025-04-11');
  assert.deepEqual(counts(early), [88, 39, 8, 2]);
  assert.deepEqual(counts(middle), [156, 89, 31, 14]);
  assert.deepEqual(counts(late), [180, 102, 41, 20]);
  assert.equal(early.records.activations.length, 0);
  assert.deepEqual(middle.records.activations.map((a) => a.activation_id), ['L001', 'L003']);
  assert.equal(late.attendee, null);
  assert.equal(historyView(raw, '2025-04-20').attendee.verifiedVisitors, 2050);
  assert.equal(early.targetPlan.target_version, 'Sponsor launch plan');
  assert.equal(middle.targetPlan.target_version, 'Sponsor revised plan');
  assert.equal(late.report.confirmedValue, 2000000);
  assert.equal(late.report.proposedValue, 3910000);
  assert.equal(late.report.cashReceived, null);
  assert.equal(late.workbookConfirmedPartnerships, 24);
  assert.equal(late.report.proposalOpportunities, 42);
  assert.deepEqual(late.report.funnel.map((s) => s.count), late.report.funnel.map((_, i) =>
    late.campaigns.reduce((sum, c) => sum + c.funnel[i].count, 0)));
});

test('base, stretch, contributions, budget and shared capacity reconcile', () => {
  const funded = plan.bets.filter((b) => b.decision === 'Fund');
  assert.equal(plan.base.cash, 1500000);
  assert.equal(plan.stretch.cash, 2431000);
  assert.equal(total(funded, 'increment') + plan.baseline.cash, plan.base.cash);
  assert.equal(total(funded, 'additionalWins') + plan.baseline.additionalWins, plan.base.signed);
  assert.equal(total(funded, 'prospects') + plan.baseline.prospects, plan.base.prospects);
  assert.equal(total(funded, 'hours') + plan.baseline.hours + plan.reserve.hours, plan.capacityHours);
  assert.equal(total(funded, 'budget') + plan.baseline.budget + plan.reserve.budget, plan.budget);
  assert.deepEqual(plan.bets.map((b) => Number(score(b).toFixed(2))), [4.6, 4.1, 3.45, 2.75, 2.05]);
});

test('dated ledger sums partial receipts and excludes future, opening-time, late and in-kind items', () => {
  const seed = createSeed();
  const now = demoView(seed, plan, plan.demoAsOf);
  assert.deepEqual(counts(now), [130, 64, 29, 11]);
  assert.equal(now.report.cashReceived, 522500);
  assert.equal(now.report.projectedCash, 2213375);
  assert.equal(total(now.campaigns, 'cashReceived'), now.report.cashReceived);
  assert.equal(total(now.campaigns, 'projectedCash'), now.report.projectedCash);
  assert.equal(now.records.payments.find((p) => p.id === 'PAC-001-C').receivedAt, '');
  assert.equal(now.records.payments.find((p) => p.id === 'PKG-INK-A').preFestivalCash, 0);
  const before = demoView(seed, plan, '2027-02-15');
  assert.equal(before.report.cashReceived, 0);
  assert.equal(before.report.confirmedValue, 0);
  assert.equal(before.records.opportunities.find((o) => o.id === 'PAC-001').signedAt, '');
  for (const row of [
    { id: 'PAC-001-A', receivedAt: '2027-03-13T09:59', expected: 47500 },
    { id: 'PAC-001-A', receivedAt: '2027-03-13T10:00', expected: 0 },
    { id: 'PAC-001-A', receivedAt: '2027-03-13T10:01', expected: 0 },
  ]) {
    const fixture = structuredClone(seed);
    Object.assign(fixture.payments.find((p) => p.id === row.id), { status: 'received', receivedAt: row.receivedAt });
    const eventDay = demoView(fixture, plan, '2027-03-14', 'packages');
    assert.equal(eventDay.report.cashReceived, row.expected);
    assert.equal(eventDay.records.payments.find((p) => p.id === 'PAC-001-C').preFestivalCash, 0);
  }
});

async function start(database, options) {
  const server = createApp({ database, apiKey: '', ...options });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  const call = async (path, body, method = 'POST') => {
    const response = await fetch(url + path, body === undefined ? {} : {
      method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { status: response.status, data: await response.json() };
  };
  return { call, close: async () => { server.close(); await once(server, 'close'); } };
}

test('HTTP workflow diagnoses the gap, follows up, confirms a task, posts a receipt and survives restart', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'growth-'));
  const db = join(temp, 'database.sqlite');
  let app = await start(db);
  t.after(async () => { if (app) await app.close(); await unlink(db); await rmdir(temp); });
  const scope = { mode: 'demo', asOf: '2027-02-19', campaignId: 'all' };
  const comparePath = '/api/view?mode=demo&asOf=2027-02-19&campaignId=packages';
  const ask = async (message, history = [], options = scope) => (await app.call('/api/copilot', { ...options, message, history })).data;
  const first = await ask('Diagnose Packaged activations.');
  assert.match(first.answer, /PAC-001-A.*47,500/);
  assert.match(first.answer, /1\/6 \(16\.7%\)/);
  const history = [{ role: 'user', content: 'Diagnose Packaged activations.' }, { role: 'assistant', content: first.answer }];
  const followUp = await ask('Which specific records support that view?', history);
  assert.match(followUp.answer, /PAC-001-A.*2027-02-16/);
  const before = (await app.call(comparePath)).data;
  const suggestion = await ask('Draft a task to recover this overdue deposit.', history);
  assert.equal(suggestion.draft.opportunityId, 'PAC-001');
  assert.equal((await app.call(comparePath)).data.records.tasks.length, before.records.tasks.length);
  const saved = await app.call('/api/copilot/confirm', { token: suggestion.draft.token, edits: {} });
  assert.equal(saved.status, 201);
  assert.equal(saved.data.owner, 'Meera Iyer');
  assert.equal((await app.call('/api/copilot/confirm', { token: suggestion.draft.token, edits: {} })).status, 400);
  const paymentPath = '/api/records/payments/PAC-001-A';
  const current = (await app.call(paymentPath)).data;
  const update = await app.call(paymentPath,
    { version: current.version, status: 'received', receivedAt: '2027-02-19T11:00' }, 'PUT');
  assert.equal(update.status, 200);
  assert.equal((await app.call(paymentPath, { version: current.version, amount: 1 }, 'PUT')).status, 400);
  const after = (await app.call(comparePath)).data.report;
  assert.equal(after.cashReceived, 47500);
  assert.equal(after.overduePayments, 0);
  assert.equal(after.projectedCash - before.report.projectedCash, 47500);
  const post = await ask('What is the latest Packaged activations cash and overdue status for PAC-001-A?');
  assert.match(post.answer, /47,500 received/);
  assert.match(post.answer, /No overdue/);
  assert.match(post.answer, /PAC-001-A.*posted 2027-02-19 11:00 IST/);
  assert.match((await ask('What is the median proposed value of stale Packaged activations cash proposals?')).answer, /5 stale cash proposals.*1,05,000/);
  const groupText = (await ask('Which industries generated more than ₹4 lakh in confirmed value?', [], {
    mode: 'historical', asOf: '2025-04-11', campaignId: 'all',
  })).answer;
  assert.match(groupText, /Consumer products: ₹4,50,000/);
  assert.match(groupText, /Mobility: ₹4,45,000/);
  const numericGroupText = (await ask('Which industries generated more than 400000 INR in confirmed cash?', [], {
    mode: 'historical', asOf: '2025-04-11', campaignId: 'all',
  })).answer;
  assert.doesNotMatch(numericGroupText, /Food and beverage/);
  assert.match((await ask('What was the causal uplift of the activation?')).answer, /cannot establish causal uplift/);
  assert.match((await ask('How much historical cash did we receive?', [], {
    mode: 'historical', asOf: '2025-04-11', campaignId: 'all',
  })).answer, /Historical cash receipts are unavailable/);
  await app.close();
  app = await start(db);
  const reopened = (await app.call(comparePath)).data;
  assert.equal(reopened.report.cashReceived, 47500);
  assert(reopened.records.tasks.some((t) => t.id === saved.data.id));
  const campaign = await app.call('/api/records/campaigns/packages');
  assert.equal((await app.call('/api/records/campaigns/packages', { version: campaign.data.version, spend: 23000 }, 'PUT')).status, 200);
  assert.equal((await app.call(comparePath)).data.report.spend, 23000);
  const opportunity = await app.call('/api/records/opportunities/PAC-003');
  assert.equal((await app.call('/api/records/opportunities/PAC-003',
    { version: opportunity.data.version, closedAt: '2027-02-19' }, 'PUT')).status, 200);
  const changed = (await app.call(comparePath)).data.report;
  assert.equal(changed.staleProposals, 4);
  assert.equal(changed.projectedCash, 378375 - 39375);
});

test('Gemini tool wiring can execute a novel grouped query over fresh records', async (t) => {
  const payloads = [];
  const fetcher = async (_url, options) => {
    const b = JSON.parse(options.body);
    payloads.push(b);
    const parts = payloads.length === 1 ? [{ functionCall: { name: 'inspect_records', args: {
      table: 'opportunities', groupBy: 'segment', metric: 'sum', valueField: 'confirmed',
      filters: [{ field: 'support', op: 'eq', value: 'cash' }],
    } } }] : [{ text: 'Grouped by segment using the latest eligible confirmed values.' }];
    return Response.json({ candidates: [{ content: { role: 'model', parts } }] });
  };
  const app = await start(':memory:', { apiKey: 'test-only-key', fetcher });
  t.after(app.close);
  const result = await app.call('/api/copilot', { mode: 'demo', asOf: '2027-02-19', campaignId: 'packages',
    message: 'Group confirmed cash by sponsor segment.' });
  assert.equal(result.data.engine, 'Gemini');
  const reply = payloads[1].contents.at(-1).parts[0].functionResponse.response.result;
  assert.equal(reply.count, 24);
  assert.deepEqual(reply.groups[0], { group: 'Food and beverage', count: 4, value: 95000 });
});

test('tool grounding keeps historical cash separate and redirects a payment ID looked up as a deal', async (t) => {
  const replies = [];
  const fetcher = async (_url, opts) => {
    const payload = JSON.parse(opts.body);
    const last = payload.contents.at(-1).parts[0];
    if (last.functionResponse) {
      replies.push(last.functionResponse.response.result);
      return Response.json({ candidates: [{ content: { role: 'model', parts: [{ text: 'Source queried.' }] } }] });
    }
    const args = /industries/.test(last.text) ? { table: 'opportunities', groupBy: 'industry', metric: 'sum', valueField: 'confirmed',
      filters: [{ field: 'stage', op: 'eq', value: 'partner_confirmed' }] }
      : { table: 'opportunities', filters: [{ field: 'id', op: 'eq', value: 'PAC-001-A' }] };
    return Response.json({ candidates: [{ content: { role: 'model', parts: [{ functionCall: { name: 'inspect_records', args } }] } }] });
  };
  const app = await start(':memory:', { apiKey: 'test-only-key', fetcher });
  t.after(app.close);
  await app.call('/api/copilot', { mode: 'historical', asOf: '2025-04-11', campaignId: 'all', message: 'Which industries lead in confirmed cash?' });
  await app.call('/api/copilot', { mode: 'demo', asOf: '2027-02-19', campaignId: 'packages', message: 'Show the latest PAC-001-A record.' });
  assert.deepEqual(replies[0].groups.slice(0, 3).map(({ group, value }) => [group, value]),
    [['Consumer products', 450000], ['Mobility', 445000], ['Food and beverage', 390000]]);
  assert.equal(replies[1].matchingIdsInOtherTables[0].table, 'payments');
  assert.equal(replies[1].matchingIdsInOtherTables[0].row.amount, 47500);
});
