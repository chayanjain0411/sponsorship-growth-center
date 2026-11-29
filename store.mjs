import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createSeed } from './seed.mjs';

export const fields = {
  campaigns: {
    name: 'required', owner: 'required', start: 'date!', deadline: 'date!', status: ['active', 'held', 'declined', 'completed'],
    budget: 'amount', spend: 'amount', target: 'amount', hours: 'amount', prospects: 'amount',
    reviewDate: 'date', testSample: 'amount', testSuccesses: 'amount',
  },
  opportunities: {
    campaignId: 'required', brandId: 'required', brand: 'required', segment: 'required',
    support: ['cash', 'in_kind'], owner: 'required', created: 'date!', conversationAt: 'date', proposalAt: 'date', signedAt: 'date',
    closedAt: 'date', proposed: 'amount', confirmed: 'amount', expectedClose: 'date', deadline: 'date!',
    testPitchAt: 'date', depositCommitmentAt: 'date', note: 'text',
  },
  payments: {
    opportunityId: 'required', amount: 'positive', scheduledAt: 'time!', receivedAt: 'time',
    status: ['scheduled', 'received', 'void'], owner: 'required',
  },
  tasks: {
    title: 'required', campaignId: 'required', opportunityId: 'text', owner: 'required', deadline: 'date!',
    status: ['open', 'in progress', 'done'], note: 'text',
  },
};

export class InputError extends Error {}
function assert(check, message) {
  if (!check) throw new InputError(message);
}
export function validDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00.000Z');
  return Number.isFinite(+d) && d.toISOString().slice(0, 10) === v;
}
function validate(collection, row, state) {
  for (const [key, type] of Object.entries(fields[collection])) {
    const value = row[key];
    if (Array.isArray(type)) assert(type.includes(value), 'Choose a valid ' + key + '.');
    else if (type === 'amount' || type === 'positive') {
      assert(Number.isSafeInteger(value) && value >= (type === 'positive' ? 1 : 0) && value <= 1000000000,
        key + ' must be a valid whole number.');
    } else if (type.startsWith('date')) {
      assert((!value && type === 'date') || validDate(value), 'Enter a valid date for ' + key + '.');
    } else if (type.startsWith('time')) {
      assert((!value && type === 'time') || (validDate(value?.slice(0, 10)) &&
        /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)), 'Enter a valid IST date and time for ' + key + '.');
    } else assert(typeof value === 'string' && (type !== 'required' || value.trim()) && value.length <= 1800,
      'Enter a valid ' + key + '.');
  }
  if (row.campaignId) assert(state.campaigns.some((c) => c.id === row.campaignId), 'Choose an existing campaign.');
  if (collection === 'campaigns') {
    assert(row.deadline >= row.start, 'Campaign deadline must follow its start.');
    assert(row.testSuccesses <= row.testSample && (!row.testSample || row.reviewDate >= row.start), 'Enter a review date and a valid test sample.');
    assert(!state.opportunities.some((o) => o.campaignId === row.id && o.created < row.start), 'Campaign start must precede its existing opportunities.');
  }
  if (collection === 'opportunities') {
    const c = state.campaigns.find((c) => c.id === row.campaignId);
    assert(row.created >= c.start && row.deadline >= row.created, 'Creation and deadline must follow the campaign start.');
    assert(!row.conversationAt || row.conversationAt >= row.created, 'Conversation must follow creation.');
    assert(!row.proposalAt || (row.conversationAt && row.proposalAt >= row.conversationAt), 'Proposal must follow a conversation.');
    assert(!row.signedAt || (row.proposalAt && row.signedAt >= row.proposalAt && row.confirmed > 0), 'Signing needs a proposal and a positive confirmed value.');
    assert(row.signedAt || !row.confirmed, 'Confirmed value requires a signing date.');
    assert(!row.closedAt || (!row.signedAt && row.closedAt >= (row.proposalAt || row.conversationAt || row.created)),
      'Only an unsigned opportunity can be marked lost.');
    assert(!row.testPitchAt || row.testPitchAt >= row.created, 'Test pitch must follow creation.');
    assert(!row.depositCommitmentAt || (row.testPitchAt && row.depositCommitmentAt >= row.testPitchAt), 'A deposit commitment must follow its test pitch.');
    const other = state.opportunities.filter((o) => o.id !== row.id && o.brandId === row.brandId);
    assert(other.every((o) => o.campaignId === row.campaignId && o.brand === row.brand), 'A brand ID must have one name and one owning campaign.');
    const linked = state.payments.filter((p) => p.opportunityId === row.id && p.status === 'received');
    assert(linked.every((p) => row.signedAt && p.receivedAt.slice(0, 10) >= row.signedAt) &&
      linked.reduce((sum, p) => sum + p.amount, 0) <= row.confirmed, 'Adjust linked receipts before changing the signing date or value.');
    assert(!state.tasks.some((t) => t.opportunityId === row.id && t.campaignId !== row.campaignId),
      'Move linked tasks before changing the opportunity campaign.');
  }
  if (row.opportunityId) {
    const o = state.opportunities.find((o) => o.id === row.opportunityId);
    assert(o && (!row.campaignId || row.campaignId === o.campaignId), 'Choose an opportunity in this campaign.');
    if (collection === 'payments') {
      assert(row.scheduledAt.slice(0, 10) >= o.created, 'Payment schedule must follow opportunity creation.');
      if (row.status === 'received') {
        assert(row.receivedAt && o.signedAt && row.receivedAt.slice(0, 10) >= o.signedAt, 'A receipt needs an IST time on or after signing.');
        const other = state.payments.filter((p) => p.opportunityId === o.id && p.id !== row.id && p.status === 'received');
        assert(other.reduce((sum, p) => sum + p.amount, row.amount) <= o.confirmed, 'Posted receipts would exceed the confirmed value.');
      } else assert(!row.receivedAt, 'Clear the receipt time when a payment is scheduled or void.');
    }
  }
}

export function openStore(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const sql = new DatabaseSync(path);
  sql.exec(`PRAGMA busy_timeout = 4000;
    CREATE TABLE IF NOT EXISTS records (collection TEXT, id TEXT, version INTEGER, payload TEXT, PRIMARY KEY(collection,id));
    CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY);`);
  const select = sql.prepare('SELECT collection, id, version, payload FROM records ORDER BY rowid');
  const get = sql.prepare('SELECT id, version, payload FROM records WHERE collection=? AND id=?');
  const insert = sql.prepare('INSERT INTO records VALUES (?, ?, 1, ?)');
  const update = sql.prepare('UPDATE records SET version=version+1,payload=? WHERE collection=? AND id=?');
  function transaction(run) {
    sql.exec('BEGIN IMMEDIATE');
    try {
      const result = run();
      sql.exec('COMMIT');
      return result;
    } catch (error) {
      sql.exec('ROLLBACK');
      throw error;
    }
  }
  transaction(() => {
    if (sql.prepare("SELECT 1 FROM metadata WHERE key='seed-v1'").get()) return;
    for (const [type, rows] of Object.entries(createSeed())) {
      for (const { id, ...values } of rows) insert.run(type, id, JSON.stringify(values));
    }
    sql.exec("INSERT INTO metadata VALUES ('seed-v1')");
  });
  const unpack = (r) => r && ({ ...JSON.parse(r.payload), id: r.id, version: r.version });
  const snapshot = () => {
    const data = Object.fromEntries(Object.keys(fields).map((k) => [k, []]));
    for (const r of select.all()) data[r.collection].push(unpack(r));
    return data;
  };
  return {
    snapshot, get: (type, id) => unpack(get.get(type, id)), close: () => sql.close(),
    save(type, body, id) {
      assert(Object.hasOwn(fields, type), 'Unknown record type.');
      return transaction(() => {
        const current = id ? unpack(get.get(type, id)) : null;
        assert(!id || current, 'Record no longer exists.');
        assert(!current || body.version === current.version, 'This record changed. Reopen it before saving.');
        const newId = id ?? type.slice(0, 2).toUpperCase() + '-' + randomUUID().slice(0, 8).toUpperCase();
        const data = Object.fromEntries(Object.entries(fields[type]).map(([key, kind]) => {
          const value = body[key] ?? current?.[key] ?? (['amount', 'positive'].includes(kind) ? 0 : '');
          return [key, typeof value === 'string' ? value.trim() : value];
        }));
        validate(type, { ...data, id: newId }, snapshot());
        if (current) update.run(JSON.stringify(data), type, newId);
        else insert.run(type, newId, JSON.stringify(data));
        return unpack(get.get(type, newId));
      });
    },
  };
}
