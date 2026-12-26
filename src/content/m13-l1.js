/* Lesson 13.1: Well-Architected reviews (the 16 November 2026 framework with Cloud Foundations and Cloud Workloads,
   the six pillars and their current design principles, the Well-Architected Tool, lenses, risks, improvement plans,
   milestones and a risk register exported with boto3). Examples run against AWS Emulator. */
COURSE.addLessons('m13', [{
  id: 'm13-l1',
  num: '13.1',
  title: 'Well-Architected reviews',
  minutes: 60,
  label: 'Core',
  prereqs: ['m11-l5', 'm09-l5'],
  exam: ['2.2', '1.2', '4.2'],
  simple: `A Well-Architected review is a structured conversation in which the team that runs a system answers AWS's best-practice questions about it and writes down, honestly, where it falls short. The answers become a short list of high and medium risks, and the team picks the few worth fixing first. Since November 2026 the questions about the whole AWS environment (accounts, identity, guardrails) are reviewed once, separately from the questions about each workload.`,
  analogy: {
    text: `Think of the structural audit of a housing society in Pune. The society checks what everyone shares once: the foundations, the water tank, the fire exits. Each flat owner then answers a checklist for their own flat: wiring, gas line, the balcony grille. The auditor fixes nothing. They hand over a report that says "high risk: no fire extinguisher on floor 3", "medium: cracked bathroom tiles", and the date of the next audit, when the report is compared with this one.`,
    limit: `A structural audit certifies against a building code with a pass mark; a Well-Architected review has no pass mark, and the team decides which risks to fix and which to accept.`
  },
  how: [
    `### The framework, as rewritten on 16 November 2026
The {{term:AWS Well-Architected Framework}} is AWS's catalogue of design best practices, written as questions you can ask about a system. On {{fact:values.wellArchitected.updated}} AWS rewrote it and split it into two areas:

- **Cloud Foundations** holds the decisions you make once for the whole AWS environment, usually by a platform team: seven capabilities (multi-account environment, identity and access management, central observability, resource and inventory management, security and compliance, cloud financial management, and networking and connectivity) with {{fact:values.wellArchitected.foundationPractices}} best practices. AWS describes it as the blueprint for a {{term:landing zone}}, which is lesson {{lesson:m13-l3}}.
- **Cloud Workloads** holds the six {{term:pillar}}s, with {{fact:values.wellArchitected.workloadPractices}} best practices, down from 307. Each pillar is grouped into capabilities (sets of related best practices), and a workload review covers only these.

The split changes how reviews run. Root MFA, the account structure or the SCPs used to come up again in every workload review; now the platform team reviews them once for the foundation, and each product team reviews its own workload. The rewrite also retired best practices about business strategy and team structure, because they cannot be checked against how a system is built.

| Pillar | The question it asks | Design principles (16 November 2026 names) |
| --- | --- | --- |
| Operational excellence | Can you run, observe and improve it? | Implement observability for actionable insights; safely automate where possible; make frequent, small, reversible changes; refine operations frequently; anticipate failure; learn from all operational events and metrics; use managed services |
| Security | Who can do what, and would you notice an attack? | Implement a strong identity foundation; maintain traceability; apply security at all layers; automate security best practices; protect data in transit and at rest; keep people away from data; prepare for security events |
| Reliability | Does it keep working and recover from failure? | Automatically recover from failure; test recovery procedures; scale horizontally to increase aggregate workload availability; stop guessing capacity; manage change through automation |
| Performance efficiency | Does it use the right resources as demand changes? | Use managed services to reduce operational complexity; deploy workloads closer to your customers; build scalable architectures; experiment more often; consider mechanical sympathy; design for change and variable demand |
| Cost optimisation | Does it deliver value at the lowest sensible cost? | Implement Cloud Financial Management; adopt a consumption model; measure business outcomes relative to costs; use managed services and automation; implement granular cost allocation |
| Sustainability | How much energy and hardware does it consume? | Understand your impact; establish sustainability goals; maximise utilisation; anticipate and adopt new, more efficient hardware and software offerings; align computational approach to problem complexity; minimise the footprint of data and its processing |

Material written before the rewrite, including many exam practice sets, uses older principle names, for example "go global in minutes" or "stop spending money on undifferentiated heavy lifting". The ideas survived under the names above. Four pillars match the four SAA-C03 domains (secure, resilient, high-performing and cost-optimised architectures). Above the pillars sit six general principles: stop guessing your capacity needs, test systems at production scale, automate with architectural experimentation in mind, consider evolutionary architectures, drive architectures using data, and improve through game days. A *game day* is a planned exercise that simulates a failure to test the system and the people.`,
    `### What a review is
A *workload* is the set of components that delivers one business outcome. For KiranaLoop it is \`kl-platform\`: the storefront, the order API, the event pipeline and the data in \`kl-orders\`. A Well-Architected Framework Review (WAFR) runs in three phases:

1. **Prepare.** Agree the scope (one workload), who attends (the people who build and run it, plus a facilitator), which lenses apply and how long each session takes. Six pillars rarely fit into one meeting.
2. **Review.** For each question, tick the best practices that are true *today* and write the evidence in the notes. "Maybe" or "it is on the backlog" usually means no. If a question does not apply, mark it so and say why.
3. **Improve.** Turn the risks into an improvement plan: a few owned changes with dates, not a list of everything.

The AWS Well-Architected Tool records all of this. You define the workload, the Tool applies the Framework lens, and every answer gets a risk level: **high risk issue (HRI)**, **medium risk issue (MRI)** or none, depending on which best practices are missing. A *lens* is an extra set of questions for a technology or industry; AWS publishes 16 in its catalogue of official lenses, among them Serverless Applications, Generative AI, SaaS, DevOps and Migration, and you can write custom lenses for your own standards. You can add up to five lenses at a time and {{fact:values.wellArchitected.lensesPerWorkload}} to one workload. A *milestone* saves the whole review at a point in time, so the next review can be compared with it, and each lens produces a PDF report. The Tool itself has no charge.`,
    { type: 'diagram', id: 'm13-l1-d1', title: 'The review cycle for kl-platform', desc: 'Top row, left to right: Prepare (scope the kl-platform workload, invite the team, choose the Framework and Serverless lenses), then Review (answer each question with the current state and evidence in the notes), then Risks (the Tool marks high and medium risk issues), then Improvement plan (a few fixes with owners and dates). From the improvement plan an arrow goes down to Changes (the fixes are built from the backlog), then left to Milestone (the state of the review is saved), then left to the Next review, which a dashed arrow returns to the Review step. The cycle repeats before big events and after major changes.', w: 4, h: 2,
      nodes: [
        { id: 'prep', label: 'Prepare', sub: 'scope, people, lenses', icon: 'users', at: [0, 0] },
        { id: 'rev', label: 'Review', sub: 'current state + notes', icon: 'file', at: [1, 0] },
        { id: 'risk', label: 'Risks', sub: 'HRIs and MRIs', icon: 'alarm', at: [2, 0], tone: 'bad' },
        { id: 'plan', label: 'Improvement plan', sub: 'owners and dates', icon: 'workflow', at: [3, 0], tone: 'accent' },
        { id: 'next', label: 'Next review', sub: 'before the Diwali sale', icon: 'users', at: [0, 1], tone: 'muted' },
        { id: 'ms', label: 'Milestone', sub: 'state saved', icon: 'backup', at: [1, 1] },
        { id: 'chg', label: 'Changes', sub: 'built from the backlog', icon: 'pipeline', at: [2, 1], tone: 'ok' }
      ],
      edges: [
        { from: 'prep', to: 'rev' }, { from: 'rev', to: 'risk' }, { from: 'risk', to: 'plan' },
        { from: 'plan', to: 'chg' }, { from: 'chg', to: 'ms' }, { from: 'ms', to: 'next' },
        { from: 'next', to: 'rev', style: 'dashed', label: 'repeat' }
      ] },
    `### From answers to a risk register
The Tool's improvement plan lists the risks with links to guidance, but a team works from its own backlog. A *risk register* is the bridge: one row per open risk, with enough context that someone who missed the review can act on it.

| Field | What goes in it | Example (KiranaLoop, December 2026) |
| --- | --- | --- |
| Risk and pillar | HRI or MRI, and the pillar | HRI, Reliability |
| Question | The question that produced it | How do you plan for disaster recovery? |
| Evidence | The notes from the review | RPO 15 minutes and RTO 1 hour agreed; no recovery Region; never tested |
| Missing practices | The best practices not in place | Defined recovery strategy, DR test, drift management, automated recovery |
| Fix, owner, date | One change with one owner | Pilot light in ap-south-2 and a drill (lesson {{lesson:m13-l2}} and the lab); purvam; 15 January |
| Or: accepted | Who accepts it, why, until when | Identity provider: one account on the Free plan, accepted until June |

Prioritise by impact on stores and on data, not by the number of ticks. A missing DR plan for the order API outweighs three missing dashboards. Many fixes are trade-offs between pillars: a warm standby lowers recovery time and adds an hourly bill, which is exactly the discussion a review should make explicit. KiranaLoop's first review, in the worked examples below, produces the agenda for the rest of this module.`
  ],
  examples: [
    {
      title: 'Review kl-platform in the Well-Architected Tool',
      intro: `Real output from AWS Emulator, which implements the Well-Architected Tool API. You create the \`kl-platform\` workload with the Framework lens and the Serverless lens, read one Reliability question, answer six questions honestly (KiranaLoop as it stands after Module 12) and save a milestone. Before you run it, predict which answers come back as high risk.`,
      tabs: [
        { label: 'AWS CLI', lang: 'bash', code: `# 1. The workload is what you review. Two lenses: the Framework lens and the Serverless lens
WID=$(aws wellarchitected create-workload --workload-name kl-platform \\
  --description "KiranaLoop B2B ordering: storefront, order API, events and data" \\
  --environment PRODUCTION --aws-regions ap-south-1 ap-south-2 \\
  --lenses wellarchitected serverless --review-owner purvam@example.com \\
  --tags project=kiranaloop,owner=purvam --query WorkloadId --output text)
aws wellarchitected list-lenses --query "LensSummaries[?LensAlias=='wellarchitected' || LensAlias=='serverless'].[LensAlias,LensName,LensVersion]" --output text
# 2. One Reliability question and its best-practice choices
aws wellarchitected get-answer --workload-id "$WID" --lens-alias wellarchitected --question-id plan-for-dr \\
  --query 'Answer.{Question:QuestionTitle,Choices:Choices[].Title}'
# 3. Tick only what is true today. The Tool computes a risk for each answer
aws wellarchitected update-answer --workload-id "$WID" --lens-alias wellarchitected --question-id plan-for-dr \\
  --selected-choices rel_planning_for_recovery_objective_defined_recovery \\
  --notes "Business wants RPO 15 min and RTO 1 h. No recovery Region, no runbook, never tested." \\
  --query Answer.Risk --output text
aws wellarchitected update-answer --workload-id "$WID" --lens-alias wellarchitected --question-id back-up-data \\
  --selected-choices rel_backing_up_data_identified_backups_data rel_backing_up_data_secured_backups_data rel_backing_up_data_automated_backups_data \\
  --notes "PITR on kl-orders, versioned buckets (M6, M7). Nothing copied out of ap-south-1; no restore test." \\
  --query Answer.Risk --output text
aws wellarchitected update-answer --workload-id "$WID" --lens-alias wellarchitected --question-id identities \\
  --selected-choices sec_identities_strong_sign_in sec_identities_unique sec_identities_secrets sec_identities_groups_attributes \\
  --notes "MFA, aws login, OIDC deploy role, Secrets Manager. One account, no central identity provider." \\
  --query Answer.Risk --output text
aws wellarchitected update-answer --workload-id "$WID" --lens-alias wellarchitected --question-id detect-investigate-events \\
  --selected-choices sec_detect_investigate_events_app_service_logging \\
  --notes "CloudTrail and CloudWatch Logs only. No threat detection, no automated response." \\
  --query Answer.Risk --output text
aws wellarchitected update-answer --workload-id "$WID" --lens-alias wellarchitected --question-id monitor-usage \\
  --selected-choices cost_monitor_usage_attribution_categories cost_monitor_usage_cost_mgmt_tools \\
  --notes "Cost allocation tags and two budgets since M1. No cost per 1,000 orders yet." \\
  --query Answer.Risk --output text
aws wellarchitected update-answer --workload-id "$WID" --lens-alias serverless --question-id serverless-rel-01 \\
  --selected-choices serverless-rel-01-bp-01 serverless-rel-01-bp-03 \\
  --notes "HTTP API throttling (M8), SQS between producers and consumers (M9). No quota per distributor." \\
  --query Answer.Risk --output text
# 4. Risks per pillar, then the improvement plan of one pillar
aws wellarchitected get-lens-review --workload-id "$WID" --lens-alias wellarchitected \\
  --query 'LensReview.PillarReviewSummaries[].{Pillar:PillarId,High:RiskCounts.HIGH,Medium:RiskCounts.MEDIUM,Unanswered:RiskCounts.UNANSWERED}' --output table
aws wellarchitected list-lens-review-improvements --workload-id "$WID" --lens-alias wellarchitected --pillar-id reliability \\
  --query 'ImprovementSummaries[].[QuestionId,Risk]' --output text
# 5. A milestone freezes today's answers, so the next review can be compared with it
aws wellarchitected create-milestone --workload-id "$WID" --milestone-name "2026-12 baseline before DR" --query MilestoneNumber --output text
aws wellarchitected list-milestones --workload-id "$WID" \\
  --query 'MilestoneSummaries[].{Number:MilestoneNumber,Name:MilestoneName,High:WorkloadSummary.RiskCounts.HIGH,Medium:WorkloadSummary.RiskCounts.MEDIUM}' --output table`, run: { id: 'm13-l1-review', env: 'emulator', transcript: true } }
      ],
      after: `What to notice:

- **Six answers, six risks.** Three came back HIGH (disaster recovery, threat detection, cost monitoring) and three MEDIUM. The risk depends on which best practices are missing, not on how many boxes you ticked: a single missing practice can matter more than three ticked ones.
- **The notes carry the review.** "No restore test" in the backup answer is what a colleague needs six months later; a ticked box says nothing about why.
- **The lens versions.** AWS Emulator serves the Framework lens version 2025-02-25, which predates the November 2026 rewrite, so its questions still include topics the rewrite moved to Cloud Foundations (identity) or retired (organisational priorities). The calls and the workflow are the same in your account; check the lens version the Tool shows there, and upgrade a workload to a new lens version deliberately, because the upgrade cannot be undone.
- **The milestone** recorded three HRIs and three MRIs. After lesson 13.2 and the drill you can answer \`plan-for-dr\` again, save a second milestone and show the change.`
    },
    {
      title: 'Export the open risks as a risk register',
      intro: `The Tool's improvement plan lives in the Tool; the team works from a backlog. This Python program (boto3) reads every answer of the \`kl-platform\` workload created above, keeps the high and medium risks, adds the missing best practices and the agreed fix, owner and date, and writes \`risk-register.csv\`. Real output from AWS Emulator.`,
      tabs: [
        { label: 'risk_register.py', lang: 'python', code: `"""Export the open risks of the kl-platform review as a risk register for the team's backlog."""
import csv
import boto3

wa = boto3.client("wellarchitected", region_name="ap-south-1")
wid = wa.list_workloads(WorkloadNamePrefix="kl-platform")["WorkloadSummaries"][0]["WorkloadId"]

# The fix, owner and target date the team agreed for each risk (KiranaLoop builds most of them in Module 13)
PLAN = {
    "plan-for-dr": ("Lesson 13.2: pick a DR strategy; lab: run the drill", "purvam", "2027-01-15"),
    "back-up-data": ("Lesson 13.2: AWS Backup plan with a copy to ap-south-2, restore test", "purvam", "2027-01-15"),
    "detect-investigate-events": ("Lesson 13.4: GuardDuty and Security Hub, EventBridge response", "purvam", "2027-01-31"),
    "identities": ("Lesson 13.3: Identity Center in an organisation (Paid plan, deferred)", "purvam", "accepted until 2027-06"),
    "monitor-usage": ("Lesson 13.5: cost per 1,000 orders on the dashboard", "purvam", "2027-01-31"),
}
RANK = {"HIGH": 0, "MEDIUM": 1}

rows = []
for lens in wa.list_lens_reviews(WorkloadId=wid)["LensReviewSummaries"]:
    alias = lens["LensAlias"]
    review = wa.get_lens_review(WorkloadId=wid, LensAlias=alias)["LensReview"]
    for pillar in review["PillarReviewSummaries"]:
        args = {"WorkloadId": wid, "LensAlias": alias, "PillarId": pillar["PillarId"]}
        while True:  # list_answers is paginated
            page = wa.list_answers(**args)
            for a in page["AnswerSummaries"]:
                if a["Risk"] not in RANK:
                    continue
                ans = wa.get_answer(WorkloadId=wid, LensAlias=alias, QuestionId=a["QuestionId"])["Answer"]
                missing = [c["Title"] for c in ans["Choices"]
                           if c["ChoiceId"] not in ans["SelectedChoices"] and not c["ChoiceId"].endswith(("_no", "-no"))]
                fix, owner, due = PLAN.get(a["QuestionId"], ("not planned yet: discuss at the next review", "", ""))
                rows.append({"risk": a["Risk"], "lens": alias, "pillar": pillar["PillarName"],
                             "question": a["QuestionTitle"], "missing": "; ".join(missing),
                             "notes": ans.get("Notes", ""), "fix": fix, "owner": owner, "due": due})
            if not page.get("NextToken"):
                break
            args["NextToken"] = page["NextToken"]

rows.sort(key=lambda r: (RANK[r["risk"]], r["pillar"], r["question"]))
with open("risk-register.csv", "w", newline="", encoding="utf-8") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]))
    writer.writeheader()
    writer.writerows(rows)

print(f"{len(rows)} open risks written to risk-register.csv\\n")
for i, r in enumerate(rows, 1):
    print(f"R{i:02d} {r['risk']:<6} {r['pillar']} ({r['lens']}): {r['question']}")
    print(f"    missing: {r['missing']}")
    print(f"    fix: {r['fix']} | owner: {r['owner'] or '-'} | due: {r['due'] or '-'}")`, run: { id: 'm13-l1-register', env: 'python', emulator: true, filename: 'risk_register.py' } }
      ],
      after: `What to notice:

- **The register is the agenda of this module.** Disaster recovery and backups go to lesson 13.2, threat detection to 13.4, cost per order to 13.5. The identity risk is *accepted* with a date: an organisation with Identity Center would end the Free plan (lesson 13.3), and writing that decision down is part of a good review.
- **One risk has no plan.** Per-distributor API quotas (R05) came from the Serverless lens and nobody owns it yet. A register makes gaps like this visible instead of leaving them in a console nobody opens.
- **Same API, any tool.** The same calls feed a Jira or GitHub issue importer; AWS also offers a Jira connector for the Tool. Keep the export in the repository next to the architecture decision records, so the review history lives with the code.`
    }
  ],
  tryIt: [
    { type: 'predict', prompt: `KiranaLoop's team has agreed an RPO of 15 minutes and an RTO of one hour, and Purvam wrote a DR runbook in the wiki last week. Nothing exists in ap-south-2 yet, and the runbook has never been tried. For "How do you plan for disaster recovery?", which choices can the team honestly tick?`, options: [
      { text: 'Only "Define recovery objectives for downtime and data loss".', correct: true, why: 'The objectives exist. A runbook for a Region that holds nothing is not a strategy that meets them, and an untried plan is not tested. The review records today, so the Tool will show a high risk, which is the honest result.' },
      { text: 'Objectives, defined strategy and DR testing, because the runbook would pass a test.', correct: false, why: '"Would pass" is a prediction, not evidence. Until a drill has run, the test practice is missing; this is the "maybe means no" rule.' },
      { text: '"None of these", because nothing runs in ap-south-2.', correct: false, why: 'Too harsh: agreed RPO and RTO are a real best practice in place. Under-reporting hides progress as badly as over-reporting hides risk.' },
      { text: 'All five, because the team will build them this month.', correct: false, why: 'A review captures the current state. Planned work belongs in the improvement plan, with an owner and a date.' }
    ] },
    { type: 'fill', prompt: `Since 16 November 2026 the Well-Architected Framework has two areas: ___ for decisions made once for the whole AWS environment, and ___ for each workload, which holds the six pillars. In the Tool, a saved snapshot of a review that you compare later is a ___.`, answers: [['Cloud Foundations', 'WA Cloud Foundations', 'Well-Architected Cloud Foundations', 'foundations'], ['Cloud Workloads', 'WA Cloud Workloads', 'Well-Architected Cloud Workloads', 'workloads'], ['milestone']], explain: `Cloud Foundations has seven capabilities (accounts, identity, observability, inventory, security and compliance, financial management, networking); Cloud Workloads has the six pillars. A milestone records the answers and risk counts at one moment, so a later review can show progress.` },
    { type: 'order', prompt: `Put the steps of KiranaLoop's next review in order.`, items: [
      'Agree the scope (kl-platform), the people and the lenses',
      'Answer each question with the current state and evidence in the notes',
      'Read the high and medium risks the Tool reports',
      'Choose a few fixes with owners and dates, and record accepted risks',
      'Save a milestone and export the risk register',
      'Build the fixes, then review again before the Diwali sale'
    ], explain: `Prepare, Review, Improve. The milestone is saved after the answers and the plan, so the next review can be compared with this one.` }
  ],
  mistakes: [
    { mistake: `Treating the review as an audit and ticking what the team intends to do, so the report shows almost no risks.`, fix: `Record the current state with evidence in the notes, and treat "maybe" or "on the backlog" as no. A review full of green ticks protects nobody; the value is in the honest high risks.` },
    { mistake: `Reviewing all six pillars in one four-hour meeting and finishing with eighty findings.`, fix: `Split the pillars across short sessions with the right people, and end with three to five owned improvements plus explicit acceptances. A long list without owners changes nothing.` },
    { mistake: `Reviewing account-wide topics such as root MFA, SCPs and the account structure in every workload review.`, fix: `Since November 2026 these are Cloud Foundations best practices. The platform team reviews them once for the environment; workload reviews cover the six pillars of the workload itself.` },
    { mistake: `Reviewing once at launch and never again, without a milestone.`, fix: `Save a milestone after every review and review again after major changes or before big events, such as KiranaLoop's festival sales, so progress (or decay) is measurable.` },
    { mistake: `Reviewing a Lambda-based API with the Framework lens only, so the answers stay generic.`, fix: `Add the lenses that match the technology, such as the Serverless lens for the order API. They ask about throttling, idempotency and burst behaviour that the general questions do not.` }
  ],
  production: `### Who runs reviews, and when
In product companies, architects or senior engineers facilitate reviews and the team that owns the workload answers. Typical moments: before launch, after a major change, before a peak (for KiranaLoop, the Diwali sale), after a serious incident and about once a year. Platform teams review the Cloud Foundations once for the whole environment and keep that review current as the landing zone changes.

### Making it stick
Reviews fail when the findings stay in the console. Export the risks to the backlog (the API or the Jira connector), give each one an owner and a date, and set the Tool's improvement status as the work moves. Share workloads with a central account so leaders see the risks across all teams on the dashboard; patterns repeated across teams (no DR test anywhere, no cost per transaction) are better fixed once in the foundation than in every workload. *Profiles* let you record the business priorities, so the improvement plan shows prioritised risks first; *review templates* pre-fill answers that are the same for many similar workloads; custom lenses add company rules, for example "customer data stays in India" for DPDP Act obligations.

### Trade-offs and cost
Every pillar costs something. Reliability improvements usually add standby capacity, security improvements add services such as threat detection, and performance improvements can add caches. Write the trade-off and the expected cost next to the risk, using the Pricing Calculator (lesson 13.5 covers the cost side). The Tool itself has no charge, and the Free plan blocks only services that could use up credits, so you can repeat this review in your own account; check that the console opens the Tool.`,
  deeper: `### How the Tool decides a risk
In every lens, each best practice carries a risk level. An answer's risk comes from the best practices that are missing, so one missing high-risk practice makes the whole question an HRI even if the others are ticked. "None of these" produces a high risk. You can mark a whole question, or a single best practice, as not applicable with a reason, which takes it out of the count; use that for things that truly do not exist in the workload, not for things that are hard.

### Lenses and versions
AWS updates lenses separately from the framework document. When a new version of a lens is published, a workload stays on its version until you upgrade it, and the upgrade is one-way; milestones keep the old answers. Custom lenses are JSON documents with your own pillars, questions, choices and risk rules, shareable with other accounts. A lens can contribute its own pillar list, as the Serverless lens does with its \`serverless-rel-01\` style questions.

### Automating around the review
Everything in the console is the \`wellarchitected\` API: workloads, answers, milestones, reports, shares, profiles and review templates. Teams use it to pre-fill answers from evidence (Trusted Advisor checks are integrated into the Tool), to export risks, and to block a release when an HRI on a production workload has no owner.

### The automated companion service (awareness)
Since October 2026 the Well-Architected console also offers an AI-powered service, listed there as \`Well-Architected optimization\`, that analyses deployed resources and infrastructure-as-code templates every week and returns prioritised recommendations with ready-made Systems Manager runbooks. It is available only with Business+, Enterprise On-Ramp, Enterprise or Unified Operations support plans, so a Free plan account with Basic Support cannot use it. It complements a review; it does not replace the conversation about trade-offs and accepted risks.`,
  interview: {
    answer: `I treat a Well-Architected review as a structured conversation with the team that owns the workload, not an audit. We scope one workload, pick the lenses, for example the Framework lens plus the Serverless lens for KiranaLoop's Lambda API, and answer every question with the current state and evidence in the notes. Since the November 2026 update, environment-wide topics such as the account structure and identity sit in Cloud Foundations and are reviewed once, so the workload review focuses on the six pillars. The Tool turns missing best practices into high and medium risks. Then I build a risk register: each high risk gets an owner, a fix and a date, or an explicit acceptance, and we save a milestone to measure progress at the next review.`,
    followups: [
      { q: 'What are the six pillars, and which one is most often traded against reliability?', a: 'Operational excellence, security, reliability, performance efficiency, cost optimisation and sustainability. Reliability is usually traded against cost: a warm standby in a second Region lowers recovery time but runs, and bills, every hour.' },
      { q: 'How do you stop a review from becoming box-ticking?', a: 'Record today\'s state with evidence, treat "maybe" as no, split the pillars across short sessions with the people who know the answers, and end with three to five owned improvements instead of a list of everything.' }
    ]
  },
  recall: {
    line: 'Two areas since 16 Nov 2026: Cloud Foundations (environment, reviewed once) and Cloud Workloads (six pillars, per workload). Prepare, Review, Improve; answers become HRIs and MRIs, then an improvement plan with owners, then a milestone.',
    cards: [
      { front: 'What are the two areas of the Well-Architected Framework since November 2026?', back: 'Cloud Foundations: seven capabilities for the whole environment (accounts, identity, observability, inventory, security and compliance, financial management, networking). Cloud Workloads: the six pillars, reviewed per workload.' },
      { front: 'Name the six pillars.', back: 'Operational excellence, security, reliability, performance efficiency, cost optimisation, sustainability.' },
      { front: 'Name the five reliability design principles.', back: 'Automatically recover from failure; test recovery procedures; scale horizontally to increase aggregate workload availability; stop guessing capacity; manage change through automation.' },
      { front: 'What do a lens and a milestone do in the Well-Architected Tool?', back: 'A lens adds questions for a technology or industry (for example the Serverless lens). A milestone saves the state of a review so later reviews can be compared with it.' }
    ]
  },
  quick: [
    { id: 'm13-l1-q1', type: 'single', stem: 'In the November 2026 framework, which topic is reviewed in Cloud Foundations rather than in each workload review?', options: [
      { text: 'The account structure and the permission guardrails (SCPs) of the organisation', correct: true, why: 'Multi-account environment and identity and access management are Cloud Foundations capabilities, decided once by the platform team.' },
      { text: 'The capacity mode of the kl-orders table', correct: false, why: 'That is a design choice inside one workload (performance and cost pillars).' },
      { text: 'Retry and idempotency settings of the order Lambda function', correct: false, why: 'Workload reliability; the Serverless lens asks about it too.' },
      { text: 'The cache TTL for product pages in CloudFront', correct: false, why: 'A performance decision of the storefront workload.' }
    ] },
    { id: 'm13-l1-q2', type: 'multi', stem: 'Which of these are design principles of the Reliability pillar? (Choose two.)', options: [
      { text: 'Test recovery procedures', correct: true, why: 'In the cloud you can test how a workload fails and prove the recovery before a real failure.' },
      { text: 'Automatically recover from failure', correct: true, why: 'Monitor business KPIs and run automation when a threshold is breached.' },
      { text: 'Keep people away from data', correct: false, why: 'That is a Security design principle.' },
      { text: 'Adopt a consumption model', correct: false, why: 'That is a Cost optimisation design principle.' }
    ] },
    { id: 'm13-l1-q3', type: 'short', stem: 'In the Well-Architected Tool, what do you save to record the state of a review so that a later review can be compared with it?', accept: ['milestone', 'a milestone', 're:^(a )?milestones?$'], explain: 'A milestone captures the answers and risk counts at one point in time; the Tool lists milestones with their HRI and MRI counts.' }
  ],
  refs: [
    { title: 'AWS Well-Architected Framework (updated 16 November 2026)', url: 'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html' },
    { title: 'What is AWS Well-Architected Tool?', url: 'https://docs.aws.amazon.com/wellarchitected/latest/userguide/tool.html' },
    { title: 'Using lenses in AWS WA Tool (official and custom lenses)', url: 'https://docs.aws.amazon.com/wellarchitected/latest/userguide/lenses.html' }
  ]
}]);
