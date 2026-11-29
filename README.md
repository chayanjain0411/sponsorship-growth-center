# Sponsorship Growth — Chayan Jain

RISA Labs Growth APM assignment · Challenge B · Mumbai, India

[Open the editable three-slide strategy](https://www.figma.com/slides/vIuOJsykKgtupiI5Xgn1az)

The target is **₹15.00 lakh** in base-case pretax sponsorship cash and **₹24.31 lakh** in stretch-case cash, received strictly before **13 March 2027, 10:00 IST**. The Growth Center runs locally and includes a dated historical workbook view, a simulated operating plan and ledger, and an embedded copilot.

## Run the Growth Center

1. Install Node.js **22.18 or later**. From this directory, run `npm start` and open [the Growth Center](http://127.0.0.1:4173). The app uses Node HTTP and SQLite with no package installation.
2. For live Gemini, copy `.env.example` to `.env` and set `GEMINI_API_KEY` in that ignored file or in your shell environment. The default model is `gemini-3.1-flash-lite` and `GEMINI_MODEL` overrides it. Restart the server after changing credentials. The credential stays on the server. The chat reports its engine on each answer and uses local analysis if the provider is unavailable.
3. The first launch seeds `.runtime/growth.sqlite`. Edits persist through reloads and restarts. Set `GROWTH_DB` to a new file path for a fresh demo without changing an existing database. Set `PORT` if 4173 is occupied.
4. Run `npm test` to verify source hashes, historical cutoffs, the plan bridge, payment math, the local diagnosis-to-task workflow, data persistence, and the Gemini tool loop with a simulated provider.

### Reproduce the review

Use **Simulated operations**, date **19 February 2027**, and select **Packaged activations**. If a prior run changed the seed, launch with a fresh database.

1. Open **Overview**. Packaged Activations shows **24 → 11 → 6 → 1** unique brands, **₹0** collected against **₹1,50,000**, **₹3,30,875** projected, five stale proposals, one overdue payment, and a test signal of **2/10 → Change**.
2. Ask **“Diagnose Packaged activations. Why is cash behind target?”** Follow up with **“Which receipt and opportunity support that, and when was it due?”** Look for **PAC-001-A**, linked to **PAC-001 / Lantern Drinks**, for **₹47,500**, due **16 February at 17:00 IST**.
3. Ask **“Draft a task for Meera Iyer to recover PAC-001-A by 22 February 2027.”** Check the draft’s owner, date and record ID, then select **Confirm task**. Open **Tasks** and look for the saved ID. A draft creates no record until confirmed.
4. Open **Payments**, search **PAC-001-A**, select **Edit**, and set status to **received** and receipt time to **19 February 2027, 11:00 IST**. Save. Package cash moves to **₹47,500**, its overdue count to **0**, and its projection to **₹3,78,375**. Across all campaigns, cash moves from **₹5,22,500** to **₹5,70,000**.
5. Ask **“What are the new Packaged activations cash and overdue totals, and what changed?”** Recheck after reloading and reapplying the campaign filter. The signed deal stays at ₹95,000, with some value still scheduled.
6. Ask **“How much incremental attendance did the linked sponsor activation cause?”** The app explains the missing causal comparison. For a different kind of question in live Gemini mode, ask **“In the historical workbook, compare confirmed cash opportunities by industry at 11 April 2025. Which industries generated more than ₹4 lakh?”** The expected qualifying industries are **Consumer products (₹4,50,000)** and **Mobility (₹4,45,000)**. A simpler record query is **“At 19 February, what is the median proposed face value of the five stale packaged cash proposals?”** The expected answer is **₹1,05,000**.
7. Switch to **Historical workbook**. At **15 February 2025**, the funnel is **88 → 39 → 8 → 2** with no eligible activation links. At **11 April 2025**, it is **180 → 102 → 41 → 20** with three eligible links. Ask for historical bank receipts and look for **unavailable**. At **20 April 2025**, linked attendee cohorts show observed first-touch visitor counts.

### Verification results

| Check | Observed result |
| --- | --- |
| Figma Slides | Opened all three slides in the Figma editor and visually inspected their renders. The bounds check found no clipped or overlapping text. Slide 1 displays Chayan Jain. Titles, text, tables and shapes are editable layers. |
| Reconciliation | Six automated tests passed. Workbook hashes matched, historical date filters excluded later milestones, campaign cash and costs reconciled, and a 09:59 IST payment counted while payments at 10:00 and 10:01 and in-kind items were excluded. |
| Browser workflow | The copilot diagnosed Packaged Activations, retrieved PAC-001-A on follow-up, and produced a draft for Meera Iyer. Confirming created a task. Editing the deposit moved package cash to ₹47,500, forecast to ₹3,78,375 and overdue items to zero. The browser reload and server restart checks preserved saved data. Mobile navigation focused the copilot without horizontal overflow. |
| Copilot | Live Gemini answered a dated receipt follow-up, drafted the task, compared two campaign forecast gaps, and calculated a ₹1,05,000 median over five stale proposals. The cash-only industry retest returned consumer products (₹4,50,000) and mobility (₹4,45,000) above ₹4 lakh. The app supplied updated receipt figures and identified the missing evidence for historical bank receipts and activation uplift. Gemini returned intermittent service errors or timeouts during testing, and the UI labeled local answers when this happened. Regression tests cover historical cash-only grouping and lookup of payment IDs across tables. |

## Evidence and commercial assumptions

| Type | Evidence and decision |
| --- | --- |
| Historical observation | The supplied CampusFest 2025 datasets are fictional. The sponsor workbook shows **20 current cash confirmations worth ₹20.00L** by 11 April, at a **₹95k median** and **5-day median proposal-to-confirmation time**. Consumer products, F&B and personal care account for **10 of 20** cash confirmations and **₹10.40L**. Mobility contributes **4 deals / ₹4.45L** and education **3 deals / ₹2.65L**. Media accounts for the remaining **3 / ₹2.50L**. |
| Historical observation | Cash confirmations by opportunity origin were **6 / ₹6.40L** for Warm Partner Introductions, **6 / ₹6.35L** for Partner Interest Form, and **8 / ₹7.25L** for Creator Network Referrals. This observational mix supports testing warm and high-intent routes. Relative success could reflect sponsor selection, existing relationships or assignment rules. |
| Historical observation | At the attendee workbook’s final snapshot there are **3,625 identified external people** and **2,050 unique verified external attendees**. Creator Partners (C03) has **490 identified / 175 verified visitors**, College Partnerships (C04) **500 / 385**, and Community Groups (C07) **250 / 165**, by first-touch campaign. These overlap with the respective sponsor activation links **L001**, **L002** and **L003**, via stable attendee campaign IDs. The cohorts inform offer design and do not establish sponsor-caused attendance. |
| External evidence | Mumbai offers concentrated corporate access in Bandra Kurla Complex. IIT Bombay’s documented Mood Indigo demonstrates an audience for a major college cultural festival and a local precedent for student-led execution. Mumbai's commercial and entertainment ecosystem supports consumer, mobility and media outreach. [MMRDA’s BKC report](https://mmrda.maharashtra.gov.in/sites/default/files/2021-09/Smart%20BKC%20Technical%20%26%20Financial%20Feasibility%20Report.pdf) · [IIT Bombay’s Mood Indigo report](https://www.iitb.ac.in/breaking-news/mood-indigo-2024-spectacular-celebration-culture-and-creativity) · [UNESCO’s Mumbai profile](https://www.unesco.org/en/creative-cities/mumbai) |
| Planning assumption | A fictional two-day Mumbai festival with a single host campus in Powai, availability of a student-run team and permission to sell a finite list of sponsor rights. Group prospect meetings in BKC and centralise delivery on campus to limit travel and buildout. Sponsor permission, activation space, procurement readiness, and access to previous partners or alumni are to be validated in week one. |
| Planning assumption | **18 Jan–13 Mar 2027** across eight working weeks. Four team members at **10 hours each per week**, for **320 hours**. **₹1.20L max sponsor-acquisition spend**. Festival production and any taxes are outside this budget. Amounts are whole-INR, pretax and gross of acquisition spend. |
| Simulated data | The operating roster, cases, campaign spend, tests, opportunities, tasks and dated receipts are synthetic. They provide a reproducible exercise in running the 2027 plan. |

Segment selection starts with rights and buying intent. Give each prospective brand a score out of 10 for student fit (0–3), decision-maker access (0–3), deposit timing (0–3), and inventory fit (0–1). Start at 7/10 and require a named buyer, a written pre-event payment date, measurable deliverables, and a category slot. Give cash priority in overlapping rights. F&B, personal care and consumer brands buy product trial. Mobility buyers can sponsor a campus pickup zone or a demo with verified redemptions. Education and career brands can buy campus workshops and opt-in leads. Media can receive fixed creator inventory after the priority lists are covered.

Offer **₹75k sampling/trial**, **₹1L workshop or lead capture**, and **₹1.5L capped category rights**. For example, a creator-led trial uses one opt-in QR flow and a weekly redemption report. A campus partnership uses a staffed workshop with unique registrations and check-ins. Agree consent and category exclusivity before selling. Cap the base category-rights inventory at four slots. Probe approval and payment dates in the first buyer meeting. In the base case, contract **50% on signing**, **25% by 5 March** and **25% after the festival**. Collect the final instalment through normal invoicing and omit it from the target. The stretch case requires earlier approvals or renegotiated terms averaging **85% before opening**.

## Target and sensitivity

Funnel counts are unique brands. Each conversion uses the immediately preceding stage count. Revenue uses signed cash opportunity amounts with one signed cash opportunity per winning brand in the plan. Counts are planning outcomes rounded to whole brands and the displayed conversions divide those counts.

| Case | Prospects | Conversations | Cash proposals | Signed cash deals | Mean signed value | Confirmed value | Proposal to sign | Share collected by opening | Pre-festival cash |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Historical, 11 Apr 2025 | 180 | 102 / 180 = 56.7% | 41 / 102 = 40.2% | 20 / 41 = 48.8% | ₹1.00L | ₹20.00L | 5 days median | Unavailable | Unavailable |
| Base | 180 | 90 / 180 = 50.0% | 40 / 90 = 44.4% | 20 / 40 = 50.0% | ₹1.00L | ₹20.00L | 10 calendar days | 75% | **₹15.00L** |
| Stretch | 180 | 105 / 180 = 58.3% | 50 / 105 = 47.6% | 26 / 50 = 52.0% | ₹1.10L | ₹28.60L | 7 calendar days | 85% | **₹24.31L** |

- **Base deal mix** is 8 × ₹75k + 8 × ₹1L + 4 × ₹1.5L = ₹20L. Cash equals 20 × ₹1L × 75%. The opening target is **₹14.05L after ₹95k funded acquisition spend**, or **₹13.80L** if the full cap is spent.
- **Stretch deal mix** is 6 × ₹80k + 16 × ₹1.1L + 4 × ₹1.55L = ₹28.60L, equivalent to 26 × ₹1.10L. Cash equals ₹28.60L × 85%. This requires better conversion within the same roster, a richer offer mix and earlier invoice clearance. Capacity and category caps still apply.
- **Most sensitive within the tested range** is proposal-to-sign. At 37.5% of 40 proposals instead of 50%, five fewer wins remove **₹3.75L**. A 10 percentage point collection miss removes **₹2.00L**, and a ₹10k mean deal-size miss removes **₹1.50L**, with other inputs fixed. At 60% proposal-to-sign, 24 wins imply **₹18.00L** at base economics. Recover deposits and address approval bottlenecks before feeding more leads into stalled proposals.
- **Timing.** The first pitches start in January. Base proposals need ten days to sign and a further ten-day lead for open-pipeline forecast credit. With an end-of-day expected-close date and a 10:00 opening, the last qualifying date is **2 March**. Balances beyond the opening timestamp are excluded even if marked received.

## Bets and execution

Weighted scores use cash potential (40%), evidential fit (25%), speed to cash (20%), and execution ease (15%). Cash potential uses this scale for genuinely incremental pre-festival cash: 1 below ₹0.5L, 2 from ₹0.5L to below ₹1L, 3 from ₹1L to below ₹2L, 4 from ₹2L to below ₹4L, 5 at ₹4L or more. Evidence ranges from an untested assumption to strong analogous workbook evidence. Speed ranges from late or uncertain procurement to reusing a buyer and format. Ease ranges from needing an external vendor or new approvals to working inside existing inventory and team tools. Scores are planning judgments.

| Rank and decision | Ratings (cash / evidence / speed / ease) | Score | Incremental cash | Budget / hours / timeline | First test |
| --- | --- | ---: | ---: | --- | --- |
| 1. Fund partner renewals | 5 / 4 / 5 / 4 | 4.60 | ₹4.50L | ₹25k / 80h / 18 Jan–12 Feb | Offer right of first refusal to ten past partners or alumni buyers. Reuse existing approvals and creative. |
| 2. Fund warm introductions | 4 / 5 / 4 / 3 | 4.10 | ₹3.00L | ₹20k / 72h / 25 Jan–19 Feb | Ask for 20 named decision-maker intros. Reward qualified meetings and cluster them geographically. |
| 3. Fund packaged activations | 3 / 4 / 4 / 3 | 3.45 | ₹1.50L | ₹30k / 50h / 1–26 Feb | Pitch ten fixed packages with dated deposits, including a capped sponsor-funded student concert pass pilot. |
| 4. Hold sponsor microsite | 2 / 3 / 3 / 4 | 2.75 | ₹0.75L potential | ₹15k / 32h / 8–19 Feb if opened | Invite one alumni cohort to a short offer page. Release the test only if the warm pipeline thins and the joint reserve can cover the cost and effort. |
| 5. Decline agency title hunt | 3 / 2 / 1 / 1 | 2.05 | ₹1.50L potential | ₹55k / 65h / 25 Jan–5 Feb if opened | Seek five briefs with written buyer terms and no advance retainer. The proposed cost and hours exceed the reserve, and procurements threaten the cutoff. |

Use **₹6.00L direct outreach baseline + ₹4.50L renewals + ₹3.00L warm + ₹1.50L packs = ₹15.00L**. The assumed wins are **8 + 6 + 4 + 2**, at ₹75k of pre-festival cash per base win. Contributions are the assigned cash from mutually exclusive prospect cohorts above the direct-only plan. Their incrementality is an assumption to test. Microsite or agency would substitute for a cohort, so their hypothetical cash stays outside the base and stretch totals. A brand with multiple routes goes to the earliest eligible route in the order renewal → warm → packaged → direct. An alternate route can assist the owning team but collects no second credit. The seed uses a stable brand ID with a single campaign owner. One-time handoffs must move the whole brand and any linked work together.

| Cohort | Unique brand allotment | Base talks / proposals / wins | Stretch talks / proposals / wins | Funded spend / hours |
| --- | ---: | ---: | ---: | --- |
| Direct outreach | 50 | 24 / 14 / 8 | 27 / 16 / 9 | ₹20k / 80h |
| Renewals | 40 | 24 / 12 / 6 | 26 / 14 / 8 | ₹25k / 80h |
| Warm introductions | 55 | 27 / 8 / 4 | 32 / 12 / 6 | ₹20k / 72h |
| Packaged activations | 35 | 15 / 6 / 2 | 20 / 8 / 3 | ₹30k / 50h |
| Total | 180 | 90 / 40 / 20 | 105 / 50 / 26 | **₹95k / 282h** |

The shared reserve is **₹25k and 38h**. Track hours across campaigns, including transport, proposal review, creative and chasing receipts. Allocate reserve first to funded tests that hit scale thresholds and can clear the deadline. If a test is short on sample, extend once for at most seven days within the close gate. Test outcomes inform which bet to fund and do not estimate causal cash lift.

| Strategy | Biggest risk | Gate and early metric | Scale | Change | Stop |
| --- | --- | --- | --- | --- | --- |
| Renewals | Spend freeze | 5 Feb or 10 asks, proposal-ready commitments / asks | ≥5/10, open next 15 | 3–4/10, reprice a tier | ≤2/10, shift hours to warm |
| Warm | Buyer introduction stalls | 12 Feb or 20 asks, held buyer meetings / asks | ≥8/20, add 15 asks | 4–7/20, change referrers | ≤3/20, cap the channel |
| Packs | Late deposits or loss of paid ticket sales | 19 Feb or 10 pitches, dated commitments / pitches | ≥4/10, release package slots within capacity. Passes also require the cash condition below. | 2–3/10, simplify rights and terms | ≤1/10, freeze custom work |
| Microsite | Low volume or low fit | 19 Feb or 100 visits, qualified forms / visits | ≥6/100, open one cohort if resourced | 3–5/100, rewrite offer and form | ≤2/100, keep on hold |
| Agency | Cost and slow approvals | 5 Feb or 5 briefs, buyer meetings with written terms / briefs | ≥3/5, seek new budget approval for one mandate | 1–2/5, renegotiate fee | 0/5, close the channel |

### Sponsor-funded student concert passes

As one option in the ten package pitches, offer a youth-oriented food and beverage, personal care, or consumer brand a capped allocation of free passes for verified students from any college. The sponsor buys fixed visibility and aggregate reporting on passes claimed and students checked in. Include sampling only where the venue allows it. UChicago runs a limited, donor-funded student concert ticket program, and UConn markets student-event activations to corporate sponsors. Local willingness to pay is part of the test. [UChicago Sponsor-a-Student](https://chicagopresents.uchicago.edu/sponsor-student-program) · [UConn student-event sponsorship](https://subog.uconn.edu/work-with-subog/)

Offer one pass per verified college ID, with a venue-approved allocation and a waitlist. Show the pass package and a standard package so the buyer's price difference estimates the extra sponsorship attributable to the passes. Release passes only when the extra sponsor cash has cleared by **5 March** and exceeds the expected lost net ticket contribution plus incremental delivery cost. Count likely paid sales displaced by conversion or capacity once. Use checked-in students for sponsor reporting and validate the paid-sales and staffing assumptions before committing inventory.

**Illustrative economics.** A 200-pass allocation could displace 75 paid seats at ₹400 of net contribution per seat. With ₹12,000 in added delivery cost, the break-even extra cash is **75 × ₹400 + ₹12,000 = ₹42,000**. A ₹50,000 extra sponsor deposit would yield **₹8,000** of additional net festival cash. If the sponsor offers only ₹42,000 or less, or funds have not cleared by 5 March, use the standard package. These inputs are assumptions. Any proceeds are recorded once against Packaged Activations when received. The pilot carries no separate forecast contribution.

## Metric and source methodology

- **Historical as-of rule.** Every selected date ends at 23:59:59.999 Asia/Kolkata. Typed Excel dates are interpreted in IST, then written with +05:30. Static rows are eligible when created by the cutoff. Actual events require occurrence by the cutoff. Full-state qualification and opportunity history use the latest eligible effective timestamp per brand or opportunity, with the stable history ID breaking a timestamp tie. Original source counts are 953 interaction rows, 434 qualification rows and 230 opportunity-history rows. Import dropped 3, 1 and 2 identical repeated IDs, yielding 950, 433 and 228 unique rows. Conflicting duplicate IDs fail import.
- **Stable joins.** Join brands, contacts, campaigns, attempts, opportunities and histories via `brand_id`, `contact_id`, `sponsor_campaign_id`, `origin_interaction_id` / `interaction_id`, `attempt_id`, and `opportunity_id`. Validate brand, contact, attempt and campaign for interaction descendants and require an eligible root. Match activation IDs to a currently confirmed opportunity by `opportunity_id` and `brand_id`; join to attendee campaigns by `attendee_campaign_id`. The attendee result requires an external `person_id` and at least one admitted, verified, in-event check-in after deduping `event_id`. Assign first-touch visitor credit once per person. Publish the full-event attendee aggregate only on or after the attendee workbook’s final snapshot.
- **Prospect.** An eligible unique roster brand as of the date. Historical campaign cohorts use first eligible root touch, by time then ID, with an unattributed cohort for uncontacted brands. The demo uses its assigned campaign.
- **Conversation.** One brand with an actual positive or neutral reply, an attended meeting, or an inbound request. In the historical calculation, eligible cash-proposal progression can also witness a prior conversation when direct evidence is absent. Zero brands needed that proxy on 11 April. Introductions by themselves, deliveries, repeated attempts, negative replies and wrong contacts do not qualify. The demo uses the explicit conversation date.
- **Proposal.** One brand with at least one eligible cash opportunity that reached `proposal_sent`, `negotiating` or `partner_confirmed` by the selected date. The milestone remains after a later loss. Report the cash proposal values at each qualifying opportunity’s latest eligible state, including lost proposals. A brand with two opportunities counts once in conversion. On 11 April, 42 proposed cash opportunities map to 41 brands.
- **Signed.** A unique brand with a cash opportunity whose latest eligible state is `partner_confirmed`. This is a historical commercial confirmation proxy. The workbook has no signed contract or receipt records. At 11 April, the workbook reports 24 confirmed opportunities across both support types, including **20 cash and 4 in-kind**. In the demo, a dated signature is explicit. Opportunity counts and monetary values sum by distinct opportunity ID and its originating or assigned campaign. Historical campaign value can therefore sit in a different campaign from the brand-level funnel.
- **Receipt.** The simulated ledger records an opportunity ID, amount, scheduled date and time, receipt date and time, status and owner. Sum individually posted, received cash instalments whose receipt time is at or before the selected IST cutoff and strictly before the festival opens. Count a partially paid brand once. Ignore void, future and in-kind entries. The receipt-to-confirmed percentage is cash divided by the confirmed cash value as of that day. Historical proposed and confirmed value do not enter receipt totals.
- **Forecast.** Received cash + upcoming pre-event scheduled amounts on signed cash opportunities, capped at their unpaid confirmed value + weighted open cash pipeline. For each open deal that can close with a full ten-day collection lead, multiply its proposed value by stage probability (**6% prospect, 22% conversation, 50% proposal**) and base collectible share (**75%**), rounded to whole INR. These probabilities are planning inputs. Exclude lost and in-kind deals, overdue scheduled amounts and dates outside the window. Flag unsigned proposals stale at seven calendar days. At the seed, **₹5,22,500 received + ₹2,85,000 signed scheduled + ₹14,05,875 open weighted = ₹22,13,375 projected**. The rolling forecast and the fixed planning target answer different questions.
- **Experiment and spend.** The packages gate derives pitches and dated commitments from opportunity rows. The other campaign-level test samples and spend are simulated manually reported values. Campaign targets are allocation targets and can be edited independently of the strategic ₹15L target.

### Sources and tools

- The brief is `IIT BHU - RISA Labs Growth APM Assignment.pdf`. It specifies five ranked bets, exactly three strategy slides and a working Growth Center. The requested editable Figma Slides file is the strategy deliverable.
- Original workbooks are included as [Sponsor Dataset (1).xlsx](data/source/Sponsor%20Dataset%20%281%29.xlsx) and [Attendee Dataset.xlsx](data/source/Attendee%20Dataset.xlsx). The app also serves both originals from its historical overview. Both copies match the originals byte for byte. The sponsor workbook's **Read me** and **Field guide** are included in the read-only JSON projection and accessible at `/api/guides`.
- Python with openpyxl reads the source workbooks. Rebuild the projection with `python import_sources.py data/source` after installing openpyxl. Node, SQLite, vanilla HTML/CSS/JS and native Figma Slides layers power the deliverables. The implementation was built specifically for this assignment without a prebuilt dashboard or deck template.
- Gemini selects from read-only dashboard, record query and dated comparison tools. Its tool outputs use the same functions and current SQLite snapshot as the dashboard. Drafts have a confirmation token and expire after 30 minutes. Local analysis covers core dated diagnostics and the task workflow when Gemini is unavailable. [Google’s Gemini function-calling documentation](https://ai.google.dev/gemini-api/docs/function-calling)

### Limitations

- The historical source is fictional with no bank or campaign cost data. The new plan extrapolates from that source and external venue evidence. It requires validation against a real event's audience, inventory, vendor constraints and buyer procurement timelines.
- It is a local, single-workspace app. No CRM sync, authentication, automated email, bank matching, tax treatment, or causal attribution is built in. SQLite stores the current record plus event dates. Historical workbook snapshots are versioned source records. Demo corrections apply to the current stored record, and demo spend is a current entered total with no spend history.
- Live Gemini requires network access, a usable model and a valid reviewer-provided key. Google receives the selected fictional data needed to answer a question. Local mode can give qualifying totals, campaign comparisons and a task draft, with broader free-form questions handled by Gemini.
