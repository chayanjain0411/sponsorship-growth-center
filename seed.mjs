import { plan, score } from './plan.mjs';

const campaignSpecs = [
  { id: 'direct', ...plan.baseline, target: plan.baseline.cash, owner: 'Arjun Verma', start: '2027-01-18', deadline: '2027-03-02', status: 'active', spend: 12600 },
  ...plan.bets.map((b, i) => ({ ...b, budget: b.decision === 'Fund' ? b.budget : 0, target: b.decision === 'Fund' ? b.increment : 0,
    start: ['2027-01-18', '2027-01-25', '2027-02-01', '2027-02-08', '2027-01-25'][i],
    deadline: ['2027-02-12', '2027-02-19', '2027-02-26', '2027-02-19', '2027-02-05'][i],
    status: ['active', 'active', 'active', 'held', 'declined'][i], spend: [18200, 11500, 21700, 0, 0][i], score: score(b) })),
];
const campaignFields = ['id','name','owner','start','deadline','status','budget','spend','target','hours','prospects','reviewDate','testSample','testSuccesses'];
const demographics = [
  ['Food and beverage', 'Copper Soda'], ['Consumer products', 'Cobalt Supply'],
  ['Mobility', 'Harbour Rides'], ['Education', 'Northgate Careers'],
  ['Media', 'Studio Violet'], ['Personal care', 'Tidal Care'],
];
const specs = {
  direct: [50, 36, 17, 7, 3, [105000, 90000, 115000]],
  renewals: [40, 30, 18, 8, 4, [120000, 100000, 95000, 105000]],
  warm: [55, 40, 18, 8, 3, [110000, 95000, 110000]],
  packages: [35, 24, 11, 6, 1, [95000]],
};
const feb = (d) => '2027-02-' + String(d).padStart(2, '0');

export function createSeed() {
  const opportunities = [];
  const payments = [];
  for (const campaign of campaignSpecs) {
    if (!specs[campaign.id]) continue;
    const [planned, known, spoken, proposed, signed, deals] = specs[campaign.id];
    for (let i = 0; i < planned; i++) {
      const [segment, brand] = demographics[i % demographics.length];
      const id = campaign.id.toUpperCase().slice(0, 3) + '-' + String(i + 1).padStart(3, '0');
      const created = i < known ? feb(1 + i % 5) : feb(20 + i % 6);
      const proposalAt = i < proposed ? feb(campaign.id === 'packages' ? 7 + i % 4 : 8 + i % 9) : '';
      const signedAt = i < signed ? feb(16 + i % 3) : '';
      const proposedAmount = i < signed ? deals[i] : 85000 + (i % 5) * 10000;
      const aid = campaign.id === 'packages' && i === 0 ? 'Lantern Drinks' : brand + ' ' + id;
      opportunities.push({ id, campaignId: campaign.id, brandId: 'BR-' + id, brand: aid, segment, support: 'cash',
        owner: campaign.owner, created, conversationAt: i < spoken ? feb(6 + i % 2) : '', proposalAt, signedAt, closedAt: '',
        proposed: proposedAmount, confirmed: signedAt ? deals[i] : 0,
        expectedClose: i < spoken + 5 && i >= signed ? feb(campaign.id === 'packages' ? 26 : 25 + i % 3) : '',
        testPitchAt: campaign.id === 'packages' && i < 10 ? feb(7 + i % 4) : '',
        depositCommitmentAt: campaign.id === 'packages' && i < 2 ? feb(13 + i) : '',
        deadline: proposalAt ? '2027-02-26' : '2027-03-02',
        note: campaign.id === 'packages' && i > 0 && i < proposed ? 'Awaiting buyer decision or deposit date.' : '' });
      if (!signedAt) continue;
      const deposit = Math.round(proposedAmount * .5);
      const unpaid = campaign.id === 'packages';
      payments.push({ id: id + '-A', opportunityId: id, amount: deposit, scheduledAt: signedAt + 'T17:00',
        receivedAt: unpaid ? '' : signedAt + 'T16:00', status: unpaid ? 'scheduled' : 'received', owner: campaign.owner });
      payments.push({ id: id + '-B', opportunityId: id, amount: Math.round(proposedAmount * .25), scheduledAt: '2027-03-05T17:00',
        receivedAt: '', status: 'scheduled', owner: campaign.owner });
      payments.push({ id: id + '-C', opportunityId: id, amount: proposedAmount - deposit - Math.round(proposedAmount * .25),
        scheduledAt: '2027-03-13T12:00', receivedAt: '2027-03-13T12:00', status: 'received', owner: campaign.owner });
    }
  }
  // This print credit belongs to the package trial's existing brand.
  opportunities.push({ id: 'PKG-INK', campaignId: 'packages', brandId: 'BR-PAC-001', brand: 'Lantern Drinks', segment: 'Food and beverage',
    support: 'in_kind', owner: 'Meera Iyer', created: '2027-02-10', conversationAt: '2027-02-11', proposalAt: '2027-02-12',
    signedAt: '2027-02-17', closedAt: '', proposed: 15000, confirmed: 15000, expectedClose: '', deadline: '2027-02-25', note: 'Print credits.' });
  payments.push({ id: 'PKG-INK-A', opportunityId: 'PKG-INK', amount: 15000, scheduledAt: '2027-02-17T18:00',
    receivedAt: '2027-02-17T18:00', status: 'received', owner: 'Meera Iyer' });
  const campaigns = campaignSpecs.map((c) => Object.fromEntries(campaignFields.map((k) => [k, c[k] ?? ({
    reviewDate: { renewals: '2027-02-05', warm: '2027-02-12', packages: '2027-02-19' }[c.id] ?? '',
    testSample: { renewals: 10, warm: 20 }[c.id] ?? 0,
    testSuccesses: { renewals: 6, warm: 7 }[c.id] ?? 0,
  })[k]])));
  const tasks = [
    { id: 'TK-001', title: 'Reconfirm package inventory with production', campaignId: 'packages', opportunityId: '', owner: 'Meera Iyer', deadline: '2027-02-22', status: 'open', note: 'Confirm slots before new offers.' },
    { id: 'TK-002', title: 'Send second-wave alumni intro shortlist', campaignId: 'warm', opportunityId: '', owner: 'Kabir Shah', deadline: '2027-02-23', status: 'in progress', note: 'Prioritize decision-maker introductions.' },
  ];
  return { campaigns, opportunities, payments, tasks };
}
