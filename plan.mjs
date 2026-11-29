function scenario(prospects, conversations, proposals, signed, average, collectible, daysToSign) {
  return { prospects, conversations, proposals, signed, average, collectible, daysToSign,
    confirmed: signed * average, cash: Math.round(signed * average * collectible) };
}

export const plan = {
  city: 'Mumbai', start: '2027-01-18', festivalStart: '2027-03-13T10:00:00+05:30',
  demoAsOf: '2027-02-19', budget: 120000, capacityHours: 320, collectionLeadDays: 10,
  base: scenario(180, 90, 40, 20, 100000, .75, 10),
  stretch: scenario(180, 105, 50, 26, 110000, .85, 7),
  probabilities: { prospect: .06, conversation: .22, proposal: .50 },
  baseline: { name: 'Direct outreach', cash: 600000, budget: 20000, hours: 80, prospects: 50, additionalWins: 8 },
  reserve: { budget: 25000, hours: 38 },
  weights: { cash: .40, evidence: .25, speed: .20, ease: .15 },
  bets: [
    {
      id: 'renewals', name: 'Partner renewals', owner: 'Riya Kapoor', decision: 'Fund',
      scores: [5, 4, 5, 4], increment: 450000, budget: 25000, hours: 80, prospects: 40, additionalWins: 6,
      timeline: '18 Jan–12 Feb', review: '5 Feb · 10 asks', kpi: 'Proposal-ready / asks', minimum: 10, scaleAt: 5, changeAt: 3,
      why: 'Known contacts and a proven format can shorten approval.',
      test: 'Pitch a right-of-first-refusal offer to 10 alumni or past partners.',
      risk: 'Prior partners have frozen spend.',
      scale: '5–10 of 10 → open next 15', change: '3–4 of 10 → reprice one tier', stop: '0–2 of 10 → shift hours to warm intros',
    }, {
      id: 'warm', name: 'Warm introductions', owner: 'Kabir Shah', decision: 'Fund',
      scores: [4, 5, 4, 3], increment: 300000, budget: 20000, hours: 72, prospects: 55, additionalWins: 4,
      timeline: '25 Jan–19 Feb', review: '12 Feb · 20 asks', kpi: 'Held meetings / intro asks', minimum: 20, scaleAt: 8, changeAt: 4,
      why: 'A trusted route gets a budget owner into the meeting.',
      test: 'Ask alumni and partners for 20 named decision-maker introductions.',
      risk: 'Introductions stall before reaching a buyer.',
      scale: '8–20 of 20 → add 15 asks', change: '4–7 of 20 → change referrers', stop: '0–3 of 20 → cap the channel',
    }, {
      id: 'packages', name: 'Packaged activations', owner: 'Meera Iyer', decision: 'Fund',
      scores: [3, 4, 4, 3], increment: 150000, budget: 30000, hours: 50, prospects: 35, additionalWins: 2,
      timeline: '1–26 Feb', review: '19 Feb · 10 pitches', kpi: 'Deposit-date commitments / pitches', minimum: 10, scaleAt: 4, changeAt: 2,
      why: 'Youth-oriented brands can buy measurable exposure to verified students through a fixed package.',
      test: 'Pitch ten standard packs with dated deposits. Include a capped pilot of sponsor-funded free student concert passes.',
      risk: 'Deposits may be late, and free passes may displace paid tickets. Release passes only if extra sponsor cash clears by 5 March and exceeds lost net ticket contribution plus added costs.',
      scale: '4–10 of 10 → release next package slots within capacity, subject to the cash condition for free passes', change: '2–3 of 10 → simplify rights and terms', stop: '0–1 of 10 → freeze custom work',
    }, {
      id: 'inbound', name: 'Sponsor microsite', owner: 'Arjun Verma', decision: 'Hold',
      scores: [2, 3, 3, 4], increment: 75000, budget: 15000, hours: 32, prospects: 0, additionalWins: 1,
      timeline: '8–19 Feb, if opened', review: '19 Feb · 100 visits', kpi: 'Qualified forms / visits', minimum: 100, scaleAt: 6, changeAt: 3,
      why: 'A short inventory and pricing page can catch high-intent buyers.',
      test: 'Send the offer page to one alumni newsletter cohort.',
      risk: 'Volume is low or inquiries are a poor fit.',
      scale: '6+ of 100 → open one cohort', change: '3–5 of 100 → revise CTA and form', stop: '0–2 of 100 → park the site',
    }, {
      id: 'agency', name: 'Agency title hunt', owner: 'Riya Kapoor', decision: 'Decline',
      scores: [3, 2, 1, 1], increment: 150000, budget: 55000, hours: 65, prospects: 0, additionalWins: 2,
      timeline: '25 Jan–5 Feb, if opened', review: '5 Feb · 5 briefs', kpi: 'Buyer meetings with written terms / briefs', minimum: 5, scaleAt: 3, changeAt: 1,
      why: 'A broker can reach title buyers outside the campus network.',
      test: 'Require five buyer briefs and terms without an upfront retainer.',
      risk: 'Agency retainer and procurement consume cash and time.',
      scale: '3–5 of 5 → approve one mandate', change: '1–2 of 5 → renegotiate fees', stop: '0 of 5 → close the channel',
    },
  ],
};

export function score(bet) {
  return bet.scores.reduce((value, rating, i) => value + rating * Object.values(plan.weights)[i], 0);
}
