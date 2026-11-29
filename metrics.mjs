export const IST = '+05:30';
export const endOfDay = (d) => d + 'T23:59:59.999' + IST;
export const day = (timestamp) => timestamp?.slice(0, 10);
export const passed = (date, cutoff) => Boolean(date && Date.parse(date.length === 10 ? endOfDay(date) : date) <= Date.parse(cutoff));
export const total = (rows, key) => rows.reduce((sum, row) => sum + (Number(row[key]) || 0), 0);
export const median = (values) => {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
export const daysBetween = (a, b) => Math.round((Date.parse(day(b)) - Date.parse(day(a))) / 86400000);

const stageNames = ['Prospects', 'Conversations', 'Proposals', 'Signed'];
const proposalMilestones = new Set(['proposal_sent', 'negotiating', 'partner_confirmed']);
const sourceTouches = new Set(['outreach_sent', 'introduction_received', 'web_inbound']);
const meaningful = (e) => e.event_type === 'meeting_held' || e.event_type === 'web_inbound' ||
  (e.event_type === 'replied' && ['positive', 'neutral'].includes(e.outcome));
const chronological = (rows, timestamp, id) => [...rows].sort((a, b) =>
  Date.parse(a[timestamp]) - Date.parse(b[timestamp]) || String(a[id]).localeCompare(String(b[id])));
const index = (rows, key) => new Map(rows.map((r) => [r[key], r]));
function group(rows, key) {
  const grouped = new Map();
  for (const r of rows) {
    if (!grouped.has(r[key])) grouped.set(r[key], []);
    grouped.get(r[key]).push(r);
  }
  return grouped;
}
function funnel(accounts) {
  const counts = [accounts.length, ...['conversation', 'proposal', 'signed'].map((key) => accounts.filter((x) => x[key]).length)];
  return counts.map((count, i) => ({ label: stageNames[i], count, denominator: i ? counts[i - 1] : null,
    rate: i && counts[i - 1] ? count / counts[i - 1] : null }));
}
function bottleneck(stages) {
  return stages.slice(1).filter((s) => s.rate !== null).sort((a, b) => a.rate - b.rate)[0] ?? null;
}

export function historyView(raw, asOf, campaignId = 'all') {
  const cutoff = endOfDay(asOf);
  const eligible = (rows, key) => rows.filter((r) => passed(r[key], cutoff));
  const campaigns = eligible(raw.campaigns, 'created_at');
  const campaignIds = new Set(campaigns.map((r) => r.sponsor_campaign_id));
  const brands = eligible(raw.brands, 'created_at');
  const brandMap = index(brands, 'brand_id');
  const brandIds = new Set(brands.map((r) => r.brand_id));
  const contacts = eligible(raw.contacts, 'created_at').filter((r) => brandIds.has(r.brand_id));
  const contactMap = index(contacts, 'contact_id');
  const interactions = chronological(eligible(raw.interactions, 'occurred_at').filter((r) =>
    brandIds.has(r.brand_id) && campaignIds.has(r.sponsor_campaign_id) &&
    contactMap.get(r.contact_id)?.brand_id === r.brand_id), 'occurred_at', 'interaction_id');
  const roots = index(interactions.filter((r) => sourceTouches.has(r.event_type)), 'interaction_id');
  const events = interactions.filter((r) => {
    if (sourceTouches.has(r.event_type)) return true;
    const root = roots.get(r.origin_interaction_id);
    return root?.brand_id === r.brand_id && root?.contact_id === r.contact_id &&
      root?.attempt_id === r.attempt_id && root?.sponsor_campaign_id === r.sponsor_campaign_id &&
      Date.parse(root.occurred_at) <= Date.parse(r.occurred_at);
  });
  const eventsByBrand = group(events, 'brand_id');
  const qualification = index(chronological(eligible(raw.qualification, 'effective_at')
    .filter((r) => brandIds.has(r.brand_id)), 'effective_at', 'history_id'), 'brand_id');
  const opportunities = eligible(raw.opportunities, 'created_at').filter((r) => brandIds.has(r.brand_id) &&
    campaignIds.has(r.sponsor_campaign_id) && contactMap.get(r.primary_contact_id)?.brand_id === r.brand_id);
  const opportunityMap = index(opportunities, 'opportunity_id');
  const history = chronological(eligible(raw.history, 'effective_at')
    .filter((r) => opportunityMap.get(r.opportunity_id)?.brand_id === r.brand_id), 'effective_at', 'history_id');
  const versions = group(history, 'opportunity_id');
  const deals = opportunities.map((o) => {
    const states = versions.get(o.opportunity_id) ?? [];
    const state = states.at(-1);
    const firstProposal = states.find((v) => proposalMilestones.has(v.stage));
    const confirmed = state?.stage === 'partner_confirmed';
    const firstConfirmed = confirmed ? states.find((v) => v.stage === 'partner_confirmed') : null;
    return { ...o, industry: brandMap.get(o.brand_id)?.industry, stage: state?.stage ?? null, effective_at: state?.effective_at ?? null,
      proposed: state?.proposed_value_inr ?? 0, confirmed: confirmed ? state.confirmed_value_inr ?? 0 : 0,
      owner_name: state?.owner_name ?? null, firstProposalAt: firstProposal?.effective_at ?? null,
      confirmedAt: firstConfirmed?.effective_at ?? null,
      daysToConfirm: confirmed && firstProposal ? daysBetween(firstProposal.effective_at, firstConfirmed.effective_at) : null };
  });
  const cashDealsByBrand = group(deals.filter((o) => o.support_type === 'cash'), 'brand_id');
  const accounts = brands.map((b) => {
    const owned = cashDealsByBrand.get(b.brand_id) ?? [];
    const touches = eventsByBrand.get(b.brand_id) ?? [];
    const root = touches.find((e) => sourceTouches.has(e.event_type));
    const direct = touches.find(meaningful);
    const proposal = owned.some((o) => o.firstProposalAt !== null);
    return { ...b, campaignId: root?.sponsor_campaign_id ?? 'unattributed', firstTouchAt: root?.occurred_at ?? null,
      conversation: Boolean(direct || proposal), conversationEvidence: direct?.interaction_id ?? (proposal ? 'cash proposal milestone' : null),
      proposal, signed: owned.some((o) => o.stage === 'partner_confirmed'),
      qualification: qualification.get(b.brand_id)?.qualification_status ?? null };
  });
  const choose = (id) => {
    const cohort = accounts.filter((a) => id === 'all' || a.campaignId === id);
    const cash = deals.filter((o) => o.support_type === 'cash' && (id === 'all' || o.sponsor_campaign_id === id));
    const signed = cash.filter((o) => o.stage === 'partner_confirmed');
    const stages = funnel(cohort);
    const proposed = cash.filter((o) => o.firstProposalAt !== null);
    const confirmedByIndustry = [...group(signed, 'industry')].map(([industry, rows]) =>
      ({ industry, count: rows.length, confirmed: total(rows, 'confirmed') })).sort((a, b) => b.confirmed - a.confirmed);
    return { id, funnel: stages, bottleneck: bottleneck(stages), qualifiedBrands: cohort.filter((a) => a.qualification === 'qualified').length,
      proposalOpportunities: proposed.length, signedOpportunities: signed.length, proposedValue: total(proposed, 'proposed'),
      confirmedValue: total(signed, 'confirmed'), confirmedByIndustry, cashReceived: null, budget: null, spend: null,
      medianSignedValue: median(signed.map((o) => o.confirmed)),
      medianProposalToConfirmDays: median(signed.map((o) => o.daysToConfirm)),
      conversationProxyOnly: cohort.filter((a) => a.conversationEvidence === 'cash proposal milestone').length };
  };
  const scoped = (rows, key) => rows.filter((r) => campaignId === 'all' || r[key] === campaignId);
  const dealIds = new Set(scoped(deals, 'sponsor_campaign_id').map((r) => r.opportunity_id));
  const activations = eligible(raw.activations, 'linked_at').filter((a) =>
    dealIds.has(a.opportunity_id) && opportunityMap.get(a.opportunity_id)?.brand_id === a.brand_id &&
    deals.find((o) => o.opportunity_id === a.opportunity_id)?.stage === 'partner_confirmed')
    .map((a) => ({ ...a, audience: raw.attendee.campaigns.find((c) => c.id === a.attendee_campaign_id)?.audience ?? null,
      ...(asOf >= raw.attendee.asOf ? { postEventEvidence: raw.attendee.campaigns.find((c) => c.id === a.attendee_campaign_id) } : {}) }));
  const targetPlan = chronological(eligible(raw.targets, 'effective_at'), 'effective_at', 'target_version').at(-1) ?? null;
  const accountScope = scoped(accounts, 'campaignId');
  const brandsInScope = new Set(accountScope.map((a) => a.brand_id));
  return { mode: 'historical', asOf, campaignId, timezone: 'Asia/Kolkata', cutoff,
    event: raw.event[0], report: choose(campaignId), targetPlan,
    workbookConfirmedPartnerships: deals.filter((o) => o.stage === 'partner_confirmed' && dealIds.has(o.opportunity_id)).length,
    campaigns: [...campaigns.map((c) => ({ ...c, ...choose(c.sponsor_campaign_id) })),
      { campaign_name: 'Unattributed brands', ...choose('unattributed') }],
    records: { brands: accountScope, contacts: contacts.filter((r) => brandsInScope.has(r.brand_id)),
      interactions: scoped(events, 'sponsor_campaign_id'), qualification: [...qualification.values()].filter((r) => brandsInScope.has(r.brand_id)),
      opportunities: scoped(deals, 'sponsor_campaign_id'), history: history.filter((r) => dealIds.has(r.opportunity_id)), activations },
    duplicates: raw.duplicates, attendee: asOf >= raw.attendee.asOf ? raw.attendee : null };
}

export function demoView(db, plan, asOf, campaignId = 'all') {
  const cutoff = endOfDay(asOf);
  const campaigns = db.campaigns.filter((c) => passed(c.start, cutoff));
  const campaignIds = new Set(campaigns.map((c) => c.id));
  const opportunities = db.opportunities.filter((o) => campaignIds.has(o.campaignId) && passed(o.created, cutoff));
  const opportunityMap = index(opportunities, 'id');
  const eligible = (rows) => rows.filter((r) => campaignId === 'all' || r.campaignId === campaignId);
  const ledger = db.payments.filter((p) => opportunityMap.has(p.opportunityId)).map((p) => {
    const o = opportunityMap.get(p.opportunityId);
    const beforeFestival = Date.parse(p.scheduledAt + IST) < Date.parse(plan.festivalStart);
    const received = p.status === 'received' && p.receivedAt && passed(p.receivedAt + IST, cutoff);
    const preFestivalCash = received && Date.parse(p.receivedAt + IST) < Date.parse(plan.festivalStart) && o.support === 'cash' ? p.amount : 0;
    const dueByCutoff = Date.parse(p.scheduledAt + IST) <= Date.parse(cutoff);
    return { ...p, status: p.status === 'received' && !received ? 'scheduled' : p.status,
      receivedAt: received ? p.receivedAt : '', campaignId: o.campaignId, brand: o.brand, preFestivalCash,
      overdue: p.status !== 'void' && !received && dueByCutoff && beforeFestival && o.support === 'cash',
      eligibleForecast: p.status !== 'void' && !received && !dueByCutoff && beforeFestival && o.support === 'cash' ? p.amount : 0 };
  });
  const rows = opportunities.map((o) => {
    const conversation = passed(o.conversationAt, cutoff);
    const proposal = conversation && passed(o.proposalAt, cutoff);
    const signed = proposal && passed(o.signedAt, cutoff);
    const closed = passed(o.closedAt, cutoff);
    const cash = o.support === 'cash';
    const payments = ledger.filter((p) => p.opportunityId === o.id);
    const cashReceived = total(payments, 'preFestivalCash');
    const projectedRemaining = signed && cash ? Math.max(0, Math.min(o.confirmed - cashReceived, total(payments, 'eligibleForecast'))) : 0;
    const stage = signed ? 'signed' : closed ? 'lost' : proposal ? 'proposal' : conversation ? 'conversation' : 'prospect';
    const weighted = cash && !signed && !closed && o.expectedClose &&
      o.expectedClose >= asOf &&
      Date.parse(plan.festivalStart) - Date.parse(endOfDay(o.expectedClose)) >= plan.collectionLeadDays * 86400000
      ? Math.round(o.proposed * plan.probabilities[stage] * plan.base.collectible) : 0;
    return { ...o, conversationAt: conversation ? o.conversationAt : '', proposalAt: proposal ? o.proposalAt : '',
      signedAt: signed ? o.signedAt : '', closedAt: closed ? o.closedAt : '', confirmed: signed ? o.confirmed : 0,
      testPitchAt: passed(o.testPitchAt, cutoff) ? o.testPitchAt : '',
      depositCommitmentAt: passed(o.depositCommitmentAt, cutoff) ? o.depositCommitmentAt : '',
      conversation, proposal: proposal && cash, signed: signed && cash, stage,
      cashReceived, projectedRemaining, weighted, stale: cash && stage === 'proposal' && daysBetween(o.proposalAt, asOf) >= 7,
      overduePayments: payments.filter((p) => p.overdue).length };
  });
  const accounts = [...group(rows, 'brandId').values()].map((owned) => ({
    ...owned[0], conversation: owned.some((o) => o.conversation),
    proposal: owned.some((o) => o.proposal), signed: owned.some((o) => o.signed),
  }));
  const choose = (id) => {
    const matches = (r) => id === 'all' || r.campaignId === id;
    const deals = rows.filter(matches);
    const payments = ledger.filter(matches);
    const cohort = accounts.filter(matches);
    const stages = funnel(cohort);
    const campaign = id === 'all' ? null : db.campaigns.find((c) => c.id === id);
    const cashReceived = total(payments, 'preFestivalCash');
    const signedScheduled = total(deals, 'projectedRemaining');
    const weightedPipeline = total(deals, 'weighted');
    const confirmedValue = total(deals.filter((o) => o.signed), 'confirmed');
    const paidBrands = new Set(deals.filter((o) => o.cashReceived > 0).map((o) => o.brandId)).size;
    const goal = id === 'all' ? plan.base.cash : campaign?.target ?? 0;
    const bet = plan.bets.find((b) => b.id === id);
    const reviewed = passed(campaign?.reviewDate, cutoff);
    const sample = id === 'packages' ? deals.filter((o) => o.testPitchAt).length : reviewed ? campaign.testSample : 0;
    const successes = id === 'packages' ? deals.filter((o) => o.testPitchAt && o.depositCommitmentAt).length : reviewed ? campaign.testSuccesses : 0;
    const test = bet ? { sample, successes, minimum: bet.minimum, kpi: bet.kpi, review: bet.review,
      recommendation: sample < bet.minimum ? 'Await sample' : successes / sample >= bet.scaleAt / bet.minimum
        ? 'Scale' : successes / sample >= bet.changeAt / bet.minimum ? 'Change' : 'Stop' } : null;
    return { id, funnel: stages, bottleneck: bottleneck(stages), goal,
      signedOpportunities: deals.filter((o) => o.signed).length,
      proposedValue: total(deals.filter((o) => o.proposal), 'proposed'),
      confirmedValue, paidBrands, paidBrandRate: stages[3].count ? paidBrands / stages[3].count : null,
      cashShareOfConfirmed: confirmedValue ? cashReceived / confirmedValue : null,
      cashReceived, signedScheduled, weightedPipeline, projectedCash: cashReceived + signedScheduled + weightedPipeline,
      actualGap: goal - cashReceived, forecastGap: goal - cashReceived - signedScheduled - weightedPipeline,
      budget: id === 'all' ? total(db.campaigns, 'budget') : campaign?.budget ?? 0,
      spend: id === 'all' ? total(campaigns, 'spend') : campaigns.find((c) => c.id === id)?.spend ?? 0,
      staleProposals: deals.filter((o) => o.stale).length, overduePayments: payments.filter((p) => p.overdue).length,
      overdueCash: total(payments.filter((p) => p.overdue), 'amount'), test,
      medianProposalToSignDays: median(deals.filter((o) => o.signed).map((o) => daysBetween(o.proposalAt, o.signedAt))) };
  };
  return { mode: 'demo', asOf, campaignId, timezone: 'Asia/Kolkata', cutoff, plan,
    report: choose(campaignId), campaigns: db.campaigns.map((c) => ({ ...c, ...choose(c.id) })),
    records: { opportunities: eligible(rows), payments: eligible(ledger), tasks: eligible(db.tasks) } };
}
