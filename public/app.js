const $ = (id) => document.getElementById(id);
const escape = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const money = (n) => n === null || n === undefined ? 'Unavailable' : new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 0,
}).format(n);
const percent = (n) => n === null || n === undefined ? '—' : (100 * n).toFixed(1) + '%';
const countLabel = (n, singular, plural = singular + 's') => n + ' ' + (n === 1 ? singular : plural);
const fieldNames = {
  name: 'Campaign name', campaignId: 'Campaign', brandId: 'Stable brand ID', brand: 'Brand name', segment: 'Sponsor segment',
  owner: 'Owner', start: 'Start date', deadline: 'Deadline', status: 'Status', budget: 'Budget (₹)', spend: 'Spend (₹)',
  target: 'Pre-festival cash goal (₹)', hours: 'Estimated team hours', prospects: 'Prospect target', reviewDate: 'Test report date',
  testSample: 'Test denominator', testSuccesses: 'Test successes', support: 'Support type', created: 'Prospect added',
  conversationAt: 'Conversation date', proposalAt: 'Proposal sent', signedAt: 'Signed date', closedAt: 'Lost date',
  proposed: 'Proposed value (₹)', confirmed: 'Confirmed value (₹)', expectedClose: 'Expected close',
  opportunityId: 'Opportunity', amount: 'Amount (₹)', scheduledAt: 'Scheduled date and time (IST)',
  receivedAt: 'Receipt date and time (IST)', testPitchAt: 'First-test pitch date', depositCommitmentAt: 'Deposit commitment logged',
  note: 'Notes', title: 'Task title', preFestivalCash: 'Eligible pre-festival cash', cashReceived: 'Eligible pre-festival cash',
};
const titleFor = (key) => fieldNames[key] ?? key.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (s) => s.toUpperCase());
const shortDate = (d) => d?.replace('T', ' ').replace('+05:30', ' IST') || '—';
const safe = (s) => escape(s || '—');
const btn = (label, action, value = '', extra = '') =>
  `<button type="button" class="button ${extra}" data-action="${action}" data-value="${escape(value)}">${escape(label)}</button>`;
const linkButton = (label, action, value) =>
  `<button type="button" class="text-button" data-action="${action}" data-value="${escape(value)}">${escape(label)}</button>`;
const pill = (label, tone = '') => `<span class="pill ${tone}">${escape(label)}</span>`;
const stageTone = (s) => ['active', 'received', 'signed', 'done', 'Scale', 'partner_confirmed'].includes(s) ? 'green'
  : ['held', 'lost', 'declined', 'Change', 'Stop', 'overdue'].includes(s) ? 'amber' : '';
const heroValue = (n) => n >= 100000 ? '₹' + (n / 100000).toFixed(2) + 'L' : money(n);
const card = (label, n, sub) => `<div class="card"><p class="caption">${escape(label)}</p><strong>${escape(n)}</strong><small>${escape(sub)}</small></div>`;
const navs = {
  demo: [['overview', 'Overview', '▦'], ['campaigns', 'Campaigns', '◎'], ['opportunities', 'Opportunities', '◇'],
    ['payments', 'Payments', '₹'], ['tasks', 'Tasks', '☑']],
  historical: [['overview', 'Overview', '▦'], ['campaigns', 'Campaigns', '◎'], ['brands', 'Brands', '◇'],
    ['opportunities', 'Opportunities', '◆'], ['interactions', 'Interactions', '≡'], ['history', 'Opportunity history', '◷'], ['activations', 'Activations', '⊕']],
};
const pageText = {
  campaigns: ['Campaigns', 'Review performance, spending and strategy gates by campaign.'],
  opportunities: ['Opportunities', 'Inspect sponsor records by stable ID, owner, stage and value.'],
  payments: ['Simulated payment ledger', 'Dates and amounts are illustrative. Received instalments count only before the festival starts.'],
  tasks: ['Tasks', 'Track follow-ups with an owner and deadline.'],
  brands: ['Historical brands', 'Unique, dated prospect accounts and their latest qualification.'],
  interactions: ['Historical interactions', 'Deduplicated outreach and response events linked to their root attempts.'],
  history: ['Opportunity stage history', 'Eligible full-state versions. The opportunity view uses each latest version.'],
  activations: ['Linked activations', 'Sponsor-to-attendee campaign associations. Observed attendance is reported separately from causality.'],
};
const state = { mode: 'demo', asOf: '', campaign: 'all', page: 'overview', search: '', offset: 0, chat: [], awaiting: false, view: null };
let config;
let refreshId = 0;
let toastTimer;
let editing;

async function api(path, body, method = 'POST') {
  const response = await fetch(path, body === undefined ? {} : {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw new Error(json.error || 'Request failed.');
  return json;
}
function notify(text) {
  clearTimeout(toastTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3800);
}
const campaignName = (id) => {
  const c = state.view.campaigns.find((r) => r.id === id);
  return c?.name ?? c?.campaign_name ?? id;
};
function changePage(page) {
  state.page = page; state.search = ''; state.offset = 0;
  render();
}
async function refresh() {
  const requestId = ++refreshId;
  const params = new URLSearchParams({ mode: state.mode, asOf: state.asOf, campaignId: state.campaign });
  const next = await api('/api/view?' + params);
  if (requestId !== refreshId) return;
  state.view = next;
  $('main').removeAttribute('aria-busy');
  $('as-of').value = state.asOf;
  $('as-of').min = state.mode === 'historical' ? config.historicalRange[0] : '';
  $('as-of').max = state.mode === 'historical' ? config.historicalRange[1] : '';
  $('campaign').innerHTML = ['<option value="all">All campaigns</option>', ...next.campaigns.map((c) =>
    `<option value="${escape(c.id)}">${escape(c.name ?? c.campaign_name)}</option>`)].join('');
  $('campaign').value = state.campaign;
  if (!$('campaign').value) {
    state.campaign = 'all';
    return refresh();
  }
  render();
}
const intro = (kicker, name, sub) =>
  `<div class="page-intro"><div class="kicker">${escape(kicker)}</div><h1>${escape(name)}</h1><p>${escape(sub)}</p></div>`;
function table(head, rows) {
  return `<div class="table-scroll"><table class="records"><thead><tr>${head.map((h) => '<th scope="col">' + escape(h) + '</th>').join('')}</tr></thead>
  <tbody>${rows.length ? rows.map((r) => '<tr>' + r.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('')
    : '<tr><td colspan="' + head.length + '" class="muted">No matching records.</td></tr>'}</tbody></table></div>`;
}
function campaignTable(campaigns, demo) {
  const columns = demo ? ['Campaign / owner', 'Cash vs goal', 'Forecast', 'Spend / budget', 'Gate', '']
    : ['Campaign', 'Prospects', 'Conversations', 'Cash proposals', 'Signed brands', 'Confirmed value'];
  return table(columns, campaigns.map((c) => {
    const str = linkButton(c.name ?? c.campaign_name, 'campaign-filter', c.id);
    if (!demo) return [str, ...c.funnel.map((stage) => escape(stage.count)), money(c.confirmedValue)];
    return [str + '<small>' + safe(c.owner) + ' · ' + safe(c.status) + '</small>',
      `<span class="value">${money(c.cashReceived)}</span><small>of ${money(c.goal)}</small>`,
      `<span class="value">${money(c.projectedCash)}</span><small>${c.overduePayments} overdue · ${c.staleProposals} stale</small>`,
      `<span class="value">${money(c.spend)}</span><small>of ${money(c.budget)}</small>`,
      c.test ? pill(c.test.recommendation, stageTone(c.test.recommendation)) + `<small>${c.test.successes}/${c.test.sample} · min ${c.test.minimum}</small>` : '—',
      btn('Edit', 'edit', 'campaigns/' + c.id)];
  }));
}
function overview(view) {
  const r = view.report;
  const demo = state.mode === 'demo';
  const scope = state.campaign === 'all' ? 'All campaigns' : campaignName(state.campaign);
  const p = view.plan;
  const hero = demo ?
    `<section class="hero"><div class="kicker">Pre-festival cash collected</div>
    <div class="hero-row"><strong id="cash-total">${heroValue(r.cashReceived)}</strong><div class="goal"><b>${heroValue(r.goal)}</b>Cash target</div></div>
    <div class="progress" role="progressbar" aria-label="Cash target completion" aria-valuemin="0" aria-valuemax="100"
      aria-valuenow="${r.goal ? Math.min(100, Math.round(r.cashReceived * 100 / r.goal)) : 0}"><span style="width:${r.goal ? Math.min(100, r.cashReceived * 100 / r.goal) : 0}%"></span></div>
    <div class="hero-row sub"><span>${r.goal ? percent(r.cashReceived / r.goal) + ' of target' : 'No funded target'}</span><span>Cutoff 13 Mar 2027 · 10:00 IST</span></div></section>` :
    `<section class="hero"><div class="kicker">Historical cash receipts</div><div class="hero-row"><strong>Unavailable</strong></div>
    <p class="sub">The workbook records proposal and confirmed value. It has no payment ledger.</p></section>`;
  const cards = demo ? card('Projected cash', money(r.projectedCash), 'Weighted pipeline and dated instalments')
    + card('Confirmed cash value', money(r.confirmedValue), r.signedOpportunities + ' signed cash opportunities')
    + card('Campaign spend', money(r.spend), money(r.budget) + ' allocated' + (scope === 'All campaigns' ? ' · ' + money(p.budget) + ' cap' : '')) :
    card('Proposed value', money(r.proposedValue), r.proposalOpportunities + ' cash opportunities')
    + card('Confirmed value', money(r.confirmedValue), r.signedOpportunities + ' cash opportunities')
    + card('Qualified brands', r.qualifiedBrands, scope === 'All campaigns' ? 'Workbook goal ' + (view.targetPlan?.qualified_brands_goal ?? 'unavailable') : 'Latest qualifying state');
  const targets = demo ? [p.base.prospects, p.base.conversations, p.base.proposals, p.base.signed] : [];
  const f = r.funnel.map((s, i) => `<div class="funnel-row"><span>${s.label}</span>
      <div class="funnel-track" aria-hidden="true"><span style="width:${r.funnel[0].count ? 100 * s.count / r.funnel[0].count : 0}%"></span></div>
      <div class="funnel-val"><b>${s.count}</b>${state.campaign === 'all' && targets[i] ? ' / ' + targets[i] : ''}
      <small>${i ? percent(s.rate) + ' of ' + s.denominator : 'unique brands'}</small></div></div>`).join('');
  const issue = r.bottleneck;
  const signal = issue ? `<div class="signal"><strong>Lowest conversion</strong> · ${escape(issue.label)} ${issue.count}/${issue.denominator}
    (${percent(issue.rate)})${demo ? ` · ${countLabel(r.staleProposals, 'stale proposal')} · ${countLabel(r.overduePayments, 'overdue payment')}` : ''}</div>` : '';
  const cashDetail = demo ? `<section class="panel"><div class="panel-head"><div><h2>Forecast components</h2><p class="sub">Simulated cash in INR by the festival cutoff.</p></div></div>
    ${table(['Received', 'Scheduled on signed deals', 'Weighted open pipeline', 'Projected', 'Gap to goal'], [[money(r.cashReceived),
    money(r.signedScheduled), money(r.weightedPipeline), money(r.projectedCash), money(r.forecastGap)]])}
    <p class="section-note">${r.paidBrands} of ${r.funnel[3].count} signed brands paid · ${percent(r.cashShareOfConfirmed)} of confirmed value received.
    Proposed face value ${money(r.proposedValue)} · Plan stretch ${money(p.stretch.cash)} · ${p.collectionLeadDays}-day collection lead.</p></section>` :
    `<section class="panel"><div class="panel-head"><div><h2>Historical source</h2><p class="sub">CampusFest 2025 · fictional workbook · dated snapshots</p></div></div>
    <p class="section-note">Workbook confirmed partnerships across both support types: ${view.workbookConfirmedPartnerships}${state.campaign === 'all' && view.targetPlan ? ' / ' + view.targetPlan.confirmed_partnerships_goal + ' target' : ''}.
    The funnel uses cash proposal and confirmation milestones at brand level.</p>
    ${table(['Industry', 'Confirmed cash opportunities', 'Confirmed value'], r.confirmedByIndustry.map((a) =>
      [escape(a.industry), a.count, money(a.confirmed)]))}
    <a href="/api/source/sponsor">Download original sponsor workbook</a> · <a href="/api/source/attendee">Download attendee workbook</a></section>`;
  return intro(demo ? 'Mumbai · Simulated operating data' : 'CampusFest 2025 · Historical workbook',
    'Sponsorship overview', scope + ' · ' + view.asOf + ' IST snapshot')
    + hero + `<div class="cards">${cards}</div><section class="panel"><div class="panel-head"><div><h2>Sponsorship funnel</h2>
    <p class="sub">Unique brands · conversion from the previous stage${demo && state.campaign === 'all' ? ' · actual / base target' : ''}</p></div>
    ${pill(demo ? 'Cash objective' : 'Cash opportunity track', 'green')}</div><div class="funnel">${f}</div>${signal}</section>`
    + cashDetail + `<section class="panel"><div class="panel-head"><div><h2>Campaign performance</h2>
    <p class="sub">${demo ? 'Compare cash and spend against the funded plan.' : 'Brand funnel uses first touch. Value follows opportunity origin.'}</p></div></div>
    ${campaignTable(view.campaigns, demo)}</section>`;
}
function recordTable(page, selected) {
  const isDemo = state.mode === 'demo';
  const recordLink = (r, key, tag) => linkButton(tag ?? r[key], 'detail', page + '/' + r[key]);
  const edit = (r) => btn('Edit', 'edit', page + '/' + r.id);
  const configs = {
    opportunities: isDemo ? [['Opportunity / brand','Campaign','Stage','Owner / deadline','Proposed','Confirmed',''],
      (r) => [recordLink(r,'id') + '<small>' + safe(r.brand) + '</small>', escape(campaignName(r.campaignId)),
        pill(r.stage, stageTone(r.stage)) + (r.stale ? '<small>Stale proposal</small>' : ''), safe(r.owner) + '<small>' + safe(r.deadline) + '</small>',
        money(r.proposed), money(r.confirmed), edit(r)]] :
      [['Opportunity / brand','Origin','Stage','Support','Proposal value','Confirmed'],
        (r) => [recordLink(r,'opportunity_id') + '<small>' + safe(r.brand_name) + '</small>', escape(campaignName(r.sponsor_campaign_id)),
          pill(r.stage ?? 'No state', stageTone(r.stage)), safe(r.support_type), money(r.proposed), money(r.confirmed)]],
    payments: [['Payment / opportunity','Amount','Scheduled IST','Receipt IST','Status','Cash counted',''],
      (r) => [recordLink(r,'id') + '<small>' + safe(r.opportunityId) + ' · ' + safe(r.brand) + '</small>', money(r.amount),
        escape(shortDate(r.scheduledAt)), escape(shortDate(r.receivedAt)), pill(r.overdue ? 'overdue' : r.status, stageTone(r.overdue ? 'overdue' : r.status)),
        money(r.preFestivalCash), edit(r)]],
    tasks: [['Task','Campaign','Owner','Due','Status',''],
      (r) => [recordLink(r,'id',r.title) + '<small>' + safe(r.id) + '</small>', escape(campaignName(r.campaignId)), safe(r.owner),
        safe(r.deadline), pill(r.status,stageTone(r.status)), edit(r)]],
    brands: [['Brand / ID','Segment','First-touch campaign','Qualification','Cash funnel milestone'],
      (r) => [recordLink(r,'brand_id',r.brand_name) + '<small>' + safe(r.brand_id) + '</small>', safe(r.industry), escape(campaignName(r.campaignId)),
        safe(r.qualification), r.signed ? 'Confirmed' : r.proposal ? 'Proposal' : r.conversation ? 'Conversation' : 'Prospect']],
    interactions: [['Interaction / brand','Campaign','Event','Result','Occurred at'],
      (r) => [recordLink(r,'interaction_id') + '<small>' + safe(r.brand_name) + '</small>', escape(campaignName(r.sponsor_campaign_id)),
        safe(r.event_type), safe(r.outcome), escape(shortDate(r.occurred_at))]],
    history: [['Version / opportunity','Brand','Stage','Effective at','Proposed','Confirmed'],
      (r) => [recordLink(r,'history_id') + '<small>' + safe(r.opportunity_id) + '</small>', safe(r.brand_name),
        pill(r.stage,stageTone(r.stage)), escape(shortDate(r.effective_at)), money(r.proposed_value_inr), money(r.confirmed_value_inr)]],
    activations: [['Link / opportunity','Brand','Attendee campaign','Linked at','First-touch visitors'],
      (r) => [recordLink(r,'activation_id') + '<small>' + safe(r.opportunity_id) + '</small>', safe(r.brand_name),
        safe(r.attendee_campaign_name), escape(shortDate(r.linked_at)), r.postEventEvidence?.visitors ?? 'Unavailable at this date']],
  };
  const [header, cells] = configs[page];
  return table(header, selected.map(cells));
}
function recordList(view) {
  const page = state.page;
  const demo = state.mode === 'demo';
  const search = state.search.trim().toLowerCase();
  const matches = (row) => Object.values(row).some((v) => String(v).toLowerCase().includes(search));
  const isCampaign = page === 'campaigns';
  const records = isCampaign ? view.campaigns.filter((c) => state.campaign === 'all' || c.id === state.campaign) : view.records[page];
  const filtered = records.filter(matches);
  const pageSize = 18;
  const selected = filtered.slice(state.offset, state.offset + pageSize);
  const [title, desc] = pageText[page];
  const singular = { campaigns: 'campaign', opportunities: 'opportunity', payments: 'payment', tasks: 'task' };
  const content = isCampaign ? campaignTable(selected, demo) : recordTable(page, selected);
  const bet = demo && isCampaign && state.campaign !== 'all' ? view.plan.bets.find((x) => x.id === state.campaign) : null;
  return intro(demo ? 'Simulated workspace' : 'Historical workbook', title, desc)
    + `<section class="panel"><div class="panel-head"><h2>${filtered.length} ${filtered.length === 1 ? 'record' : 'records'}</h2>
      <div class="table-actions"><input type="search" id="record-search" aria-label="Search records" placeholder="Search names or IDs" value="${escape(state.search)}">
      ${demo ? btn('Add ' + singular[page], 'add', page, 'primary') : ''}</div></div>
      ${content}<div class="pagination"><span class="muted">${filtered.length ? state.offset + 1 : 0}–${Math.min(state.offset + pageSize, filtered.length)} of ${filtered.length}</span>
      <div><button class="button" data-action="previous" ${state.offset ? '' : 'disabled'}>Previous</button>
      <button class="button" data-action="next" ${state.offset + pageSize < filtered.length ? '' : 'disabled'}>Next</button></div></div></section>`
    + (bet ? `<section class="panel"><div class="panel-head"><div><h2>Strategy review gate</h2><p class="sub">${escape(bet.review)} · ${escape(bet.kpi)}</p></div></div>
      <div class="stack"><article><h3>First test</h3><p>${escape(bet.test)} ${escape(bet.risk)}</p></article>
      <article><h3>Actions</h3><p>Scale ${escape(bet.scale)}<br>Change ${escape(bet.change)}<br>Stop ${escape(bet.stop)}</p></article></div></section>` : '');
}
function render() {
  if (!state.view) return;
  const item = navs[state.mode].find(([id]) => id === state.page);
  $('crumb').textContent = item?.[1] ?? 'Overview';
  $('nav').innerHTML = navs[state.mode].map(([id, label, icon]) => `<button type="button" class="nav-button" data-action="page" data-value="${id}"
    ${id === state.page ? 'aria-current="page"' : ''}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}</button>`).join('')
    + '<button type="button" class="nav-button jump-copilot" data-action="jump-copilot">Copilot</button>';
  $('main').innerHTML = state.page === 'overview' ? overview(state.view) : recordList(state.view);
  $('copilot-source').textContent = config.liveCopilot ? 'Gemini · workspace data' : 'Local analysis · workspace data';
  $('copilot-scope').textContent = (state.campaign === 'all' ? 'All campaigns' : campaignName(state.campaign)) + ' · ' + state.asOf + ' IST';
}

function showDetail(page, id) {
  const keys = { brands: 'brand_id', opportunities: 'opportunity_id', interactions: 'interaction_id', history: 'history_id', activations: 'activation_id' };
  const row = state.view.records[page].find((r) => (r.id ?? r[keys[page]]) === id);
  if (!row) return;
  const detail = (key, v) => `<div><dt>${escape(titleFor(key))}</dt><dd>${escape(typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—'))}</dd></div>`;
  $('detail-content').innerHTML = `<div class="dialog-head"><h2>${escape(row.brand ?? row.brand_name ?? row.title ?? id)}</h2>${btn('Close', 'close-detail')}</div>
    <p class="section-note">${escape(id)} · ${escape(state.asOf)} IST</p><dl class="detail-grid">${Object.entries(row).filter(([k]) => k !== 'version')
      .map(([k, v]) => detail(k, v)).join('')}</dl>`;
  $('detail').showModal();
}
function control(key, type, value) {
  const options = key === 'campaignId' ? state.view.campaigns.map((c) => [c.id, c.name])
    : key === 'opportunityId' ? state.view.records.opportunities.map((o) => [o.id, o.id + ' · ' + o.brand])
    : Array.isArray(type) ? type.map((v) => [v, v]) : null;
  if (options) {
    if (value && !options.some(([v]) => v === value)) options.push([value, value]);
    return `<select name="${key}" ${type === 'required' ? 'required' : ''}><option value="">Choose</option>${options.map(([v, label]) =>
      `<option value="${escape(v)}" ${v === value ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select>`;
  }
  if (key === 'note') return `<textarea name="note" maxlength="1800" rows="3">${escape(value)}</textarea>`;
  const inputType = type.startsWith('date') ? 'date' : type.startsWith('time') ? 'datetime-local' : ['amount','positive'].includes(type) ? 'number' : 'text';
  return `<input name="${key}" type="${inputType}" value="${escape(value)}" ${type === 'required' || type.endsWith('!') ? 'required' : ''}
    ${inputType === 'number' ? 'step="1" min="' + (type === 'positive' ? 1 : 0) + '" max="1000000000"' : 'maxlength="1800"'}>`;
}
async function showEditor(type, id) {
  const row = id ? await api('/api/records/' + type + '/' + id) : {
    campaignId: state.campaign === 'all' ? '' : state.campaign, start: state.asOf, created: state.asOf,
    deadline: state.asOf, status: { campaigns: 'active', payments: 'scheduled', tasks: 'open' }[type], support: 'cash',
  };
  editing = { type, id, version: row.version };
  const label = { campaigns: 'campaign', opportunities: 'opportunity', payments: 'payment', tasks: 'task' }[type];
  $('edit-form').innerHTML = `<div class="dialog-head"><h2>${id ? 'Edit ' + label + ' · ' + escape(id) : 'Add ' + label}</h2>${btn('Cancel', 'close-editor')}</div>
    <div class="form-grid">${Object.entries(config.fields[type]).map(([key, kind]) =>
      `<label class="${key === 'note' || key === 'title' ? 'wide' : ''}">${escape(titleFor(key))}${control(key,kind,row[key] ?? '')}</label>`).join('')}</div>
    <p class="error" id="edit-error" role="alert"></p><div class="dialog-actions"><button class="button primary">Save ${label}</button></div>`;
  $('editor').showModal();
}
$('edit-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const { type, id, version } = editing;
  const values = Object.fromEntries(new FormData(event.currentTarget));
  for (const [key, kind] of Object.entries(config.fields[type])) if (['amount','positive'].includes(kind)) values[key] = Number(values[key]);
  const button = event.submitter;
  button.disabled = true;
  try {
    await api('/api/records/' + type + (id ? '/' + id : ''), { ...values, version }, id ? 'PUT' : 'POST');
    $('editor').close();
    await refresh();
    notify('Record saved and dashboard updated.');
  } catch (e) { $('edit-error').textContent = e.message; }
  finally { button.disabled = false; }
});

const suggestions = {
  demo: ['Diagnose Packaged activations.', 'Compare cash and forecast across funded campaigns.', 'Which payments are overdue, and why?'],
  historical: ['What changed between 15 March and 11 April 2025?', 'Which campaigns had confirmed cash deals?', 'How much historical cash was received?'],
};
function chat() {
  $('messages').replaceChildren();
  if (!state.chat.length) {
    const welcome = document.createElement('p');
    welcome.className = 'welcome';
    welcome.textContent = 'Ask about a cash gap, compare campaigns, or follow a sponsorship record. You can turn a decision into a task.';
    $('messages').append(welcome);
  }
  for (const message of state.chat) {
    const e = document.createElement('article');
    e.className = 'chat ' + message.role;
    const label = document.createElement('span');
    label.className = 'byline';
    label.textContent = message.role === 'user' ? 'You' : [message.engine, message.providerStatus].filter(Boolean).join(' · ');
    e.append(label);
    const body = message.role === 'assistant' ? message.content.replace(/^\s*[-*]\s+/gm, '• ') : message.content;
    const parts = message.role === 'assistant' ? body.split(/(\*\*[^*\n]+\*\*)/g) : [body];
    for (const part of parts) {
      if (message.role === 'assistant' && part.startsWith('**') && part.endsWith('**')) {
        const emphasis = document.createElement('strong');
        emphasis.textContent = part.slice(2, -2);
        e.append(emphasis);
      } else e.append(document.createTextNode(part));
    }
    if (message.draft) {
      const f = document.createElement('form');
      f.className = 'draft';
      f.dataset.token = message.draft.token;
      f.innerHTML = `<strong>Proposed task</strong><small>${escape(message.draft.campaignId)} · ${escape(message.draft.opportunityId || 'campaign task')}</small>
       ${['title','owner','deadline','note'].map((key) => `<label>${escape(titleFor(key))}
         <input name="${key}" ${key === 'deadline' ? 'type="date"' : ''} value="${escape(message.draft[key])}" ${key !== 'note' ? 'required' : ''}></label>`).join('')}
       <button class="button primary">Confirm task</button><small class="error" role="alert"></small>`;
      e.append(f);
    }
    $('messages').append(e);
  }
  if (state.awaiting) {
    const pending = document.createElement('p'); pending.className = 'welcome'; pending.textContent = 'Checking the workspace…';
    $('messages').append(pending);
  }
  $('messages').scrollTop = $('messages').scrollHeight;
  $('suggestions').innerHTML = state.chat.length ? '' : suggestions[state.mode].map((q) =>
    `<button type="button" class="suggestion" data-action="ask" data-value="${escape(q)}">${escape(q)}</button>`).join('');
  $('send').disabled = state.awaiting;
}
async function ask(message) {
  if (!message.trim() || state.awaiting) return;
  const history = state.chat.filter((item) => item.engine !== 'Workspace').slice(-8).map(({ role, content }) => ({ role, content }));
  const requestMode = state.mode;
  state.chat.push({ role: 'user', content: message });
  state.awaiting = true;
  $('question').value = '';
  chat();
  try {
    const result = await api('/api/copilot', { mode: state.mode, asOf: state.asOf, campaignId: state.campaign, message, history });
    if (state.mode === requestMode) state.chat.push({ ...result, role: 'assistant', content: result.answer });
  } catch (e) {
    if (state.mode === requestMode) state.chat.push({ role: 'assistant', engine: 'Workspace', content: e.message });
  } finally { state.awaiting = false; chat(); }
}
$('chat-form').addEventListener('submit', (e) => { e.preventDefault(); ask($('question').value); });
$('messages').addEventListener('submit', async (e) => {
  if (!e.target.matches('.draft')) return;
  e.preventDefault();
  const f = e.target;
  const token = f.dataset.token;
  e.submitter.disabled = true;
  try {
    const task = await api('/api/copilot/confirm', { token, edits: Object.fromEntries(new FormData(f)) });
    const draft = state.chat.find((m) => m.draft?.token === token);
    if (draft) delete draft.draft;
    state.chat.push({ role: 'assistant', engine: 'Workspace', content: 'Saved ' + task.id + ' · ' + task.title + '. Due ' + task.deadline + '.' });
    await refresh();
    chat();
    notify('Task added to the workspace.');
  } catch (err) { f.querySelector('.error').textContent = err.message; }
  finally { e.submitter.disabled = false; }
});

document.addEventListener('click', async (e) => {
  const button = e.target.closest('[data-action]');
  if (!button) return;
  const { action, value } = button.dataset;
  try {
    if (action === 'page') changePage(value);
    if (action === 'campaign-filter') { state.campaign = value; state.page = 'campaigns'; state.search = ''; state.offset = 0; await refresh(); }
    if (action === 'edit') await showEditor(...value.split('/'));
    if (action === 'add') await showEditor(value);
    if (action === 'close-editor') $('editor').close();
    if (action === 'close-detail') $('detail').close();
    if (action === 'detail') showDetail(...value.split('/'));
    if (action === 'ask') ask(value);
    if (action === 'jump-copilot') $('question').focus();
    if (action === 'previous' || action === 'next') { state.offset += action === 'previous' ? -18 : 18; render(); }
  } catch (err) { notify(err.message); }
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'record-search') return;
  const cursor = e.target.selectionStart;
  state.search = e.target.value;
  state.offset = 0;
  render();
  $('record-search').focus();
  if (cursor !== null) $('record-search').setSelectionRange(cursor, cursor);
});
$('mode').addEventListener('change', async (e) => {
  state.mode = e.target.value; state.campaign = 'all'; state.page = 'overview'; state.search = ''; state.offset = 0; state.chat = [];
  state.asOf = state.mode === 'demo' ? config.demoAsOf : config.historyAsOf;
  try { await refresh(); chat(); } catch (err) { notify(err.message); }
});
$('as-of').addEventListener('change', async (e) => {
  if (!e.target.value) return;
  const previous = state.asOf;
  state.asOf = e.target.value; state.offset = 0;
  try { await refresh(); } catch (err) { state.asOf = previous; e.target.value = previous; notify(err.message); }
});
$('campaign').addEventListener('change', async (e) => {
  state.campaign = e.target.value; state.search = ''; state.offset = 0;
  try { await refresh(); } catch (err) { notify(err.message); }
});

try {
  config = await api('/api/config');
  state.asOf = config.demoAsOf;
  await refresh();
  chat();
} catch (err) {
  $('main').innerHTML = '<p class="status">Could not load workspace. ' + escape(err.message) + '</p>';
}
