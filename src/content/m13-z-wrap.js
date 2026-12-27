/* Module 13 wrap (task m13w): the one-screen summary, module references, the cheat sheet reference (dr, written in
   m13-x-dr.js), the module quiz over lessons 13.1 to 13.7, and the Phase 5 and course-final checkpoint: the first
   65-question practice exam (exam1) and the 45-minute design review mock interview (mock-kl-design-review), with a
   practical on how to sit them, a domain-level debrief (one local Python run) and a model answer for the design
   review of KiranaLoop. */
(function () {
  // The debrief program of the practical (step 3). Its RESULTS are a made-up sample, labelled as such.
  const DEBRIEF = String.raw`"""Domain debrief for a practice exam: where the points went and what to revise first.

Type your own results into RESULTS: questions and correct answers per domain, from the exam's
results page. The numbers below are a MADE-UP SAMPLE, not a real attempt.
"""
WEIGHTS = {1: 30, 2: 26, 3: 24, 4: 20}      # % of scored content (SAA-C03 exam guide)
NAMES = {1: "Design Secure Architectures", 2: "Design Resilient Architectures",
         3: "Design High-Performing Architectures", 4: "Design Cost-Optimized Architectures"}
RESULTS = {1: (20, 15), 2: (17, 13), 3: (15, 12), 4: (13, 8)}    # SAMPLE: (questions, correct)
TARGET = 0.80     # the course's booking rule: 80% or more on both practice exams
WEAK = 0.70       # a domain below this needs lessons, not only more questions

lost = {d: q - c for d, (q, c) in RESULTS.items()}
print(f"{'Domain':<40}{'weight':>7}{'correct':>9}{'score':>7}{'lost':>6}")
for d, (q, c) in sorted(RESULTS.items()):
    print(f"{d} {NAMES[d]:<38}{WEIGHTS[d]:>6}%{c:>5}/{q:<3}{c / q:>7.0%}{lost[d]:>6}")
total_q = sum(q for q, _ in RESULTS.values())
total_c = sum(c for _, c in RESULTS.values())
print(f"{'All domains':<40}{'':>7}{total_c:>5}/{total_q:<3}{total_c / total_q:>7.0%}{sum(lost.values()):>6}")

# The same scores with the exam guide's weights: what a 50-question scored exam would give
weighted = sum(WEIGHTS[d] / 100 * c / q for d, (q, c) in RESULTS.items())
print(f"Weighted by the exam guide: {weighted:.1%} (booking rule {TARGET:.0%}: {'met' if weighted >= TARGET else 'not yet'})")

# Revise where the most points are still available: weight x share of that domain you missed
gain = {d: WEIGHTS[d] * (1 - c / q) for d, (q, c) in RESULTS.items()}
print("Revise in this order (points of 100 still available per domain):")
for rank, d in enumerate(sorted(gain, key=gain.get, reverse=True), 1):
    q, c = RESULTS[d]
    note = "  <- below 70%: go back to the lessons" if c / q < WEAK else ""
    print(f"  {rank}. Domain {d}, {NAMES[d]}: {gain[d]:.1f}{note}")
`;

  COURSE.extendModule('m13', {
    summary: `**Review before you build more.** A Well-Architected review asks the team that runs a workload AWS's best-practice questions and records honest answers. Since the November 2026 rewrite, account-wide topics sit in *Cloud Foundations* and each workload is reviewed against the six {{term:pillar}}s. The Tool marks each answer as a high or medium risk; a lens such as Serverless adds questions; a milestone saves the state. Turn the risks into a short register with an owner and a date ({{lesson:m13-l1}}).

**Recovery is two numbers and a drill.** {{term:RPO}} is the data you may lose; {{term:RTO}} is how long you may be down. The business sets both, per component. {{term:Backup and restore}} takes hours and costs least; a {{term:pilot light}} takes tens of minutes and pays mainly for replicas; a {{term:warm standby}} takes minutes and adds always-on compute; {{term:multi-site active/active}} is near zero, with two production stacks and write conflicts. Replicas copy deletes, so keep PITR and {{term:AWS Backup}} copies in a locked vault as well. Fail over with data plane actions only, and prove the numbers in a drill, failback included ({{lesson:m13-l2}}).

**Accounts are the hard wall.** {{term:AWS Organizations}} gives one bill, {{term:organisational unit}}s and guardrails. An SCP caps the principals of member accounts and an RCP caps access to their resources; neither grants anything or limits the management account. {{term:AWS Control Tower}} builds the {{term:landing zone}}, and Identity Center {{term:permission set}}s give people roles in each account. Creating or joining an organisation moves a Free plan account to the Paid plan for good ({{lesson:m13-l3}}).

**Detect, measure, respond.** {{term:Amazon GuardDuty}} spots attacker behaviour; {{term:Amazon Inspector}}, {{term:Amazon Macie}}, {{term:AWS Config}} and {{term:AWS Security Hub CSPM}} measure posture. {{term:AWS Security Hub}} collects the findings, and EventBridge rules alert or apply safe fixes. Switch every trial off in every Region you turned it on ({{lesson:m13-l4}}).

**Cost is a unit number.** Estimate with the {{term:AWS Pricing Calculator}} and explain the bill with {{term:AWS Cost Explorer}} by usage type. Split it with activated {{term:cost allocation tag}}s and query CUR 2.0. Act on {{term:Cost Optimization Hub}}, rightsize before you commit, and report cost per 1,000 orders ({{lesson:m13-l5}}).

**Migrate per component.** Pick one of the {{term:7 Rs}} per component, move servers with AWS Transform MGN and databases with {{term:AWS DMS}} (full load plus change data capture), and cut over in dependency-based waves. Map concepts, not logos, to Azure and Google Cloud ({{lesson:m13-l6}}). Amazon Bedrock adds models, knowledge bases and guardrails, with in-Region or \`in.\` inference to keep data in India ({{lesson:m13-l7}}).

**Then measure it.** The lab fails the storefront and \`kl-orders\` over to ap-south-2, measures RTO from a probe log and RPO from replication timestamps, fails back and deletes every replica. The course ends with a timed practice exam and a design review of KiranaLoop.`,
    references: [
      { title: 'AWS Well-Architected Framework', url: 'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html' },
      { title: 'Disaster Recovery of Workloads on AWS: Recovery in the Cloud (AWS whitepaper)', url: 'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-workloads-on-aws.html' },
      { title: 'AWS whitepaper: organising your AWS environment using multiple accounts', url: 'https://docs.aws.amazon.com/whitepapers/latest/organizing-your-aws-environment/organizing-your-aws-environment.html' },
      { title: 'AWS Certified Solutions Architect – Associate (SAA-C03) exam guide', url: 'https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html' }
    ],
    cheatsheet: { ref: 'dr' },
    quiz: [
      { id: 'm13-q01', type: 'match', difficulty: 1, lesson: 'm13-l1', stem: 'Match each term from a Well-Architected review of `kl-platform` to what it is.', pairs: [
        { left: 'Lens', right: 'An extra set of questions for one technology or industry, such as Serverless Applications' },
        { left: 'Milestone', right: 'A saved state of the whole review, so the next review can be compared with it' },
        { left: 'High risk issue (HRI)', right: 'An answer whose missing best practices could hurt the business badly: fix first' },
        { left: 'Cloud Foundations', right: 'The account-wide capabilities a platform team reviews once, not in every workload review' },
        { left: 'Risk register', right: 'One row per open risk with evidence, the fix, an owner and a date, or who accepted it' }
      ], explain: 'The Tool records answers, risks, lenses and milestones; the team works from its own register. Since the November 2026 rewrite, root MFA, the account structure and SCPs belong to Cloud Foundations, so workload reviews stop repeating them ({{lesson:m13-l1}}).' },
      { id: 'm13-q02', type: 'single', difficulty: 2, lesson: 'm13-l1', stem: 'During the Reliability questions of the review, the team says a disaster recovery plan "is on the backlog for next quarter". What do you record?', options: [
        { text: 'The best practices as missing, the backlog item as evidence in the notes, and the resulting high risk in the register with one owner and a date, or with whoever accepts the risk and until when', correct: true, why: 'A review records what is true today. Intentions go in the notes; the risk stays open until the plan exists and has been tested ({{lesson:m13-l1}}).' },
        { text: 'The best practices as in place, because the work is planned', correct: false, why: 'Ticking intentions turns the review into a report with no risks and hides the most important finding.' },
        { text: 'The question as not applicable until next quarter', correct: false, why: 'Not applicable is for questions that do not fit the workload, with a reason. Recovery applies to every production workload.' },
        { text: 'Nothing, until the plan has been written', correct: false, why: 'Then the next milestone cannot show progress, and nobody owns the gap.' }
      ] },
      { id: 'm13-q03', type: 'single', difficulty: 2, lesson: 'm13-l2', stem: 'KiranaLoop\'s order API may lose at most 15 minutes of orders and must be back within 1 hour. It is serverless (HTTP API, Lambda, Step Functions, DynamoDB). Which strategy meets both targets at the lowest standby cost?', options: [
        { text: 'Pilot light: a global table replica of `kl-orders` in ap-south-2 and the API stack deployed there but idle, switched on by a runbook', correct: true, why: 'Live replication gives an RPO of seconds, and an idle serverless stack costs almost nothing until it serves requests. The runbook and the decision fit inside an hour ({{lesson:m13-l2}}).' },
        { text: 'Backup and restore from nightly AWS Backup copies in Hyderabad', correct: false, why: 'A nightly copy can lose up to a day of orders, far beyond 15 minutes, and redeploying plus restoring takes hours.' },
        { text: 'Warm standby with a load balancer and two tasks always on in Hyderabad', correct: false, why: 'It meets the targets but pays every hour for capacity the 1-hour RTO does not need.' },
        { text: 'Multi-site active/active with writes in both Regions', correct: false, why: 'The most expensive option, and concurrent writes to the same stock item would need conflict handling.' }
      ] },
      { id: 'm13-q04', type: 'order', difficulty: 2, lesson: 'm13-l2', stem: 'Put the steps of KiranaLoop\'s DR drill in order.', items: [
        'Agree the RPO and RTO targets and what counts as success with the business',
        'Start the probe: a read through CloudFront and an order write every second',
        'Block the primary and record the failure time',
        'Fail the order API over to ap-south-2',
        'Compute RTO from the probe log and RPO from the replication timestamps',
        'Fail back: restore Mumbai, check that Hyderabad\'s orders reached it, switch the API back',
        'Delete every replica and run the sweep'
      ], explain: 'The probe must run before the failure, or there is nothing to measure. Failback is part of the drill, not an afterthought: it proves that orders written in Hyderabad come home. Replicas bill until they are deleted ({{lesson:m13-l2}}, and the lab).' },
      { id: 'm13-q05', type: 'multi', difficulty: 2, lesson: 'm13-l2', stem: '`kl-orders` is a global table with a replica in ap-south-2 (multi-Region eventual consistency). Which statements are true? Select all that apply.', options: [
        { text: 'The Hyderabad replica accepts writes at once; failing over needs no promotion step', correct: true, why: 'Every replica of an MREC global table can be read and written at any time; the application only changes the Region it calls.' },
        { text: 'An accidental mass delete in Mumbai reaches Hyderabad within about a second', correct: true, why: 'Replication copies deletes like any other change. PITR and AWS Backup copies protect against it, the replica does not ({{lesson:m13-l2}}).' },
        { text: 'Concurrent writes to the same item in both Regions are settled by last writer wins', correct: true, why: 'The item version with the latest internal timestamp wins, for the whole item. Active/active designs give each record a home Region to avoid it.' },
        { text: 'Writes replicate in order, so the newest order in Hyderabad proves that all older ones arrived', correct: false, why: 'The relative order of changes to different items can differ between replicas. The recovery point is the moment before the first missing write.' },
        { text: 'DynamoDB bills inter-Region data transfer for the replicated items', correct: false, why: 'The global tables billing guide says DynamoDB charges no cross-Region data transfer for replication. You pay replicated write units in each Region and the replica\'s storage.' }
      ] },
      { id: 'm13-q06', type: 'short', difficulty: 2, lesson: 'm13-l2', stem: 'In a drill, Mumbai is blocked at 10:14:05. Every order acknowledged in Mumbai up to 10:14:01 is in Hyderabad, but the order acknowledged at 10:14:02 is not. What is the measured RPO, in seconds?', accept: ['4', '4 s', '4 seconds', 're:^\\s*4(\\.0+)?\\s*(s|sec|secs|seconds?)?\\s*$'], explain: 'RPO is the failure time minus the recovery point: the newest write such that it and every earlier write reached the recovery Region. 10:14:05 − 10:14:01 = 4 seconds. The order from 10:14:02 must be re-entered, even if a later order happened to arrive ({{lesson:m13-l2}}).' },
      { id: 'm13-q07', type: 'multi', difficulty: 2, lesson: 'm13-l3', stem: 'KiranaLoop attaches `kl-region-guardrail`, an SCP that denies Regional actions outside ap-south-1 and ap-south-2, to the Workloads OU. Which statements are true? Select all that apply.', options: [
        { text: 'It limits every IAM user and role in the accounts below that OU, including each account\'s root user', correct: true, why: 'An SCP caps what the principals of member accounts can do, root user included.' },
        { text: 'It has no effect on the management account, even if that account sits in the same tree', correct: true, why: 'SCPs never restrict the management account, which is one reason to keep workloads out of it ({{lesson:m13-l3}}).' },
        { text: 'A Deny at any level between the root and the account wins over an Allow elsewhere', correct: true, why: 'An action must be allowed at every level of the path; one Deny anywhere stops it.' },
        { text: 'It grants developers in those accounts access to ap-south-2', correct: false, why: 'An SCP never grants anything; IAM policies still have to allow the action.' },
        { text: 'It also stops service-linked roles from working outside the two Regions', correct: false, why: 'SCPs do not restrict service-linked roles.' }
      ] },
      { id: 'm13-q08', type: 'single', difficulty: 2, lesson: 'm13-l3', stem: 'Purvam wants to see a real SCP deny an action, on the Free plan account he has used all course. What happens if he runs `aws organizations create-organization`?', options: [
        { text: 'The account becomes the management account and moves to the Paid plan for good. And to see a deny at all, he needs a member account, because SCPs do not apply to the management account', correct: true, why: 'Creating an organisation counts as joining one, which ends the Free plan. Remaining credits keep paying until they expire, then the card is charged. That is why the lab keeps this step as an optional, Paid plan extension with a member account ({{lesson:m13-l3}}).' },
        { text: 'Nothing changes on the bill, and an SCP attached to the root then denies his own calls', correct: false, why: 'The plan changes at once and permanently, and an SCP never limits the management account.' },
        { text: 'The organisation stays in a trial for 30 days, after which he can return to the Free plan', correct: false, why: 'There is no trial and no way back: a Paid plan cannot return to the Free plan.' },
        { text: 'The call fails, because Free plan accounts cannot create organisations', correct: false, why: 'The call works; that is exactly why it is dangerous on a learning account.' }
      ] },
      { id: 'm13-q09', type: 'match', difficulty: 1, lesson: 'm13-l4', stem: 'Match each finding to the service that reports it.', pairs: [
        { left: 'An instance in a test account resolves a cryptocurrency mining pool\'s domain', right: 'Amazon GuardDuty' },
        { left: 'A Lambda function packages a library with a known CVE', right: 'Amazon Inspector' },
        { left: 'Invoice PDFs in a bucket contain bank account numbers', right: 'Amazon Macie' },
        { left: 'A bucket lost Block Public Access last Tuesday, and who changed it', right: 'AWS Config' },
        { left: 'The account scores 82% against AWS Foundational Security Best Practices', right: 'AWS Security Hub CSPM' }
      ], explain: 'GuardDuty watches behaviour (CloudTrail, flow logs, DNS); Inspector scans software; Macie inspects data in S3; Config records configuration history and evaluates rules; CSPM runs the controls of a standard, mostly as service-linked Config rules. Security Hub collects all their findings in one place ({{lesson:m13-l4}}).' },
      { id: 'm13-q10', type: 'single', difficulty: 2, lesson: 'm13-l4', stem: 'Which part of an EventBridge event pattern sends only High and Critical GuardDuty findings to the on-call topic?', options: [
        { text: '`"detail": { "severity": [{ "numeric": [">=", 7] }] }` with `"source": ["aws.guardduty"]`', correct: true, why: 'High starts at 7.0 and Critical runs from 9.0 to 10.0, so one numeric condition selects both ({{lesson:m13-l4}}).' },
        { text: '`"detail": { "severity": [{ "numeric": [">", 7] }] }`', correct: false, why: 'It misses findings with a severity of exactly 7.0, which are High.' },
        { text: '`"detail": { "severity": ["HIGH", "CRITICAL"] }`', correct: false, why: 'GuardDuty sends severity as a number in the event, so string values never match.' },
        { text: '`"detail": { "severity": [{ "numeric": [">=", 4] }] }`', correct: false, why: 'That adds every Medium finding (4.0–6.9), the alert fatigue the lesson warns about.' }
      ] },
      { id: 'm13-q11', type: 'multi', difficulty: 2, lesson: 'm13-l5', stem: 'In Cost Explorer, KiranaLoop\'s "EC2-Other" line doubled this month while the instance hours stayed flat. Which of these are billed under EC2-Other? Select all that apply.', options: [
        { text: 'NAT gateway hours and the GB it processes', correct: true, why: 'NAT gateways are billed under EC2-Other, which is why the lesson says to group by usage type, not only by service ({{lesson:m13-l5}}).' },
        { text: 'EBS volumes and snapshots', correct: true, why: 'Block storage and snapshots sit in EC2-Other, not in the instance line.' },
        { text: 'Public IPv4 addresses', correct: true, why: 'Every public IPv4 address bills by the hour and appears there.' },
        { text: 'Lambda GB-seconds of `kl-place-order`', correct: false, why: 'Lambda has its own service line.' },
        { text: 'Replicated write units of the `kl-orders` replica', correct: false, why: 'DynamoDB charges appear under DynamoDB.' }
      ] },
      { id: 'm13-q12', type: 'short', difficulty: 1, lesson: 'm13-l5', stem: 'Last month KiranaLoop\'s order path cost ₹9,000 in total, fixed and variable together, for 600,000 orders. What was the cost per 1,000 orders, in rupees?', accept: ['15', '₹15', 'Rs 15', 'Rs. 15', 'INR 15', '15 rupees', 're:^\\s*(₹|rs\\.?|inr)?\\s*15(\\.0+)?\\s*(rupees|inr)?\\s*$'], explain: 'Cost per 1,000 orders = monthly cost ÷ orders × 1,000 = 9,000 ÷ 600,000 × 1,000 = ₹15. State the month and the volume with it, because the fixed part shrinks per order as volume grows ({{lesson:m13-l5}}).' },
      { id: 'm13-q13', type: 'order', difficulty: 2, lesson: 'm13-l6', stem: 'Put the stages that every migration wave repeats in order.', items: [
        'Replicate the servers and databases while the source keeps running',
        'Launch test instances and test the application',
        'Freeze changes on the source',
        'Cut over to AWS',
        'Hypercare: a few days of close watching',
        'Decommission the source'
      ], explain: 'Test launches can repeat as often as needed because replication keeps running. Decommissioning comes last, after hypercare, so a rollback is still possible, and only then do you stop paying for both sides ({{lesson:m13-l6}}).' },
      { id: 'm13-q14', type: 'match', difficulty: 2, lesson: 'm13-l6', stem: 'A distributor moves its systems to AWS. Match each component to the most fitting of the 7 Rs.', pairs: [
        { left: 'A report emailed every night that nobody has opened for a year', right: 'Retire' },
        { left: 'A payroll system with a contract that runs three more years', right: 'Retain' },
        { left: 'A Java application server copied unchanged to EC2 with continuous block replication', right: 'Rehost' },
        { left: 'PostgreSQL on a VM moved to Amazon RDS for PostgreSQL with DMS', right: 'Replatform' },
        { left: 'An on-premises CRM replaced by a software-as-a-service CRM', right: 'Repurchase' },
        { left: 'Order intake rebuilt as Lambda functions and DynamoDB', right: 'Refactor' }
      ], explain: 'The decision is per component. Large migrations lean on retire, rehost and replatform for speed and refactor later, when real usage in AWS can be measured ({{lesson:m13-l6}}).' },
      { id: 'm13-q15', type: 'single', difficulty: 2, lesson: 'm13-l7', stem: 'The store assistant prototype calls a Claude model through Bedrock from ap-south-1. Prompts may contain store owners\' phone numbers and must be processed in India only. Which model ID prefix should the application call?', options: [
        { text: '`in.`, the India geographic inference profile, which uses only Mumbai and Hyderabad', correct: true, why: 'A geographic profile keeps inference inside one geography; the India one uses ap-south-1 and ap-south-2 ({{lesson:m13-l7}}). A guardrail should still mask the phone numbers.' },
        { text: '`apac.`, because Mumbai is in Asia Pacific', correct: false, why: 'APAC profiles can route to Tokyo, Seoul, Singapore or Sydney, outside India.' },
        { text: '`global.`, the cheapest profile', correct: false, why: 'Global profiles can use any commercial Region.' },
        { text: 'Any prefix, because providers never see Bedrock prompts', correct: false, why: 'Providers have no access to prompts, but where inference runs is a separate question, set by the profile.' }
      ] }
    ],
    checkpoint: {
      id: 'm13-checkpoint',
      title: 'Phase 5 and course final: practice exam and design review',
      minutes: 60,
      exam: 'exam1',
      mock: 'mock-kl-design-review',
      practical: {
        title: 'Sit the final under exam conditions, debrief it by domain, and defend KiranaLoop in a design review',
        brief: `This is the course final. It has three parts: the first full practice exam (65 original questions in the style of SAA-C03), a debrief that turns your result into a revision plan, and the 45-minute design review mock interview, in which you present KiranaLoop and defend its decisions. Both are linked above.

Your plan counts this as one session, but it does not fit in one evening. Book a quiet morning of about four hours: the exam ({{fact:values.saa.minutes}} minutes), a break of at least 30 minutes, the mock (45 minutes), then the debrief.

**What to hand in to yourself.** Your score per domain and the revision order, a log of every missed question with its cause, a recording of the mock with your rubric self-score, and two answers rewritten. Write your own evidence down before you open the model answer.`,
        steps: [
          `### 1. Prepare (the day before, 10 minutes)

The practice exam copies the real one where it matters: {{fact:values.saa.questions}} questions in {{fact:values.saa.minutes}} minutes, single-response questions with four options and multiple-response questions that say how many to pick. The real exam scores {{fact:values.saa.scored}} of its questions and hides {{fact:values.saa.unscored}} unscored ones among them. It reports a scaled score from 100 to 1,000, with {{fact:values.saa.passScore}} to pass, and an unanswered question counts as wrong. This practice exam is original, so treat its percentage as an estimate, not a prediction.

- Close the course notes, the cheat sheets and every other tab. Put the phone in another room.
- Have paper for a pacing table and for the questions you flag.
- Sleep. A tired brain misreads requirement words such as *least operational overhead*.`,
          { type: 'table', caption: 'Pacing plan: about 2 minutes a question, with 15 minutes kept for flags', head: ['Minute', 'Where you should be', 'If you are behind'], rows: [
            ['30', 'Question 16', 'Answer, flag and move on after about 2½ minutes on any question'],
            ['60', 'Question 32', 'Stop rereading long scenarios: read the last sentence (the requirement) first'],
            ['90', 'Question 48', 'Guess and flag the slow ones; there is no penalty for guessing'],
            ['115', 'All 65 answered', 'Use what is left for the flagged questions'],
            ['115–130', 'Review the flags only', 'Change an answer only when you can name the fact you misread']
          ] },
          `### 2. Sit the exam (130 minutes)

Start the practice exam above and the timer with it. For every question:

1. **Find the requirement first.** Highlight the words that decide it: *most cost-effective*, *least operational overhead*, *highest availability*, *without changing the application*. Two options often work, and only one fits those words.
2. **Eliminate before choosing.** Strike the options that break a stated constraint, such as a Region, a latency or a budget, or that add something nobody asked for.
3. **Commit, flag, move on.** No question deserves five minutes on the first pass.
4. **Never leave a blank.**`,
          `### 3. Debrief by domain (20 minutes)

The results page shows your score per domain. The four domains are weighted 30, 26, 24 and 20 per cent of scored content; this exam has 20, 17, 15 and 13 questions, close to those weights. The real exam has no pass mark per domain: its scoring is compensatory, so only the total decides. Its score report may show how you did per section, and AWS advises caution with that feedback. The debrief therefore asks where the most points are still available: **weight × the share of the domain you missed**. A low score in a light domain can still come first, as the sample below shows. Copy the program, type your own four results into \`RESULTS\`, and run it with \`python3 debrief.py\`.`,
          { type: 'code', lang: 'python', caption: 'debrief.py, run with a made-up sample result', code: DEBRIEF, run: { id: 'm13-checkpoint-debrief', env: 'python', filename: 'debrief.py' } },
          `In the sample, Domain 4 comes first although it carries the least weight: with 38% of it missed, it still holds 7.7 of the 100 points, slightly more than the 7.5 left in Domain 1, the heaviest domain. The weighted figure is close to the raw 74% because this exam's question counts already follow the weights; it matters more for a drill or a set with uneven counts. Then look at each missed question, not only the totals. Every question names its task statement and the lessons that teach it. Log each miss with one cause:

- **Knowledge.** You did not know a fact or a behaviour. Revise the lesson, then do that domain's 10-question drill.
- **Keyword.** You knew the services but missed *cheapest*, *fewest changes* or *managed*. Redo the question and highlight the requirement before you look at the options.
- **Second-guess.** You changed a right answer. Change answers only when you can name the fact you misread.
- **Time.** You guessed because the clock ran out. Practise the pacing table on a domain drill.

Plan one session per weak task statement, then sit the second practice exam. The course's booking advice: book SAA-C03 once both practice exams score 80% or more. If home internet is unreliable, choose a test centre in Pune, Bengaluru or Hyderabad over online proctoring.`,
          { type: 'table', caption: 'Where each task statement is taught: revise from the first lessons listed', head: ['Task statement', 'Revise first', 'Also'], rows: [
            ['1.1 Secure access to AWS resources', '{{lesson:m02-l2}}, {{lesson:m02-l3}}', '{{lesson:m02-l5}}, {{lesson:m13-l3}}, {{lesson:m01-l5}}'],
            ['1.2 Secure workloads and applications', '{{lesson:m03-l3}}, {{lesson:m03-l5}}', '{{lesson:m04-l5}}, {{lesson:m05-l3}}, {{lesson:m13-l4}}'],
            ['1.3 Data security controls', '{{lesson:m02-l6}}, {{lesson:m06-l5}}', '{{lesson:m02-l7}}, {{lesson:m07-l9}}'],
            ['2.1 Scalable and loosely coupled architectures', '{{lesson:m09-l1}}, {{lesson:m09-l2}}', '{{lesson:m09-l5}}, {{lesson:m08-l3}}, {{lesson:m08-l7}}'],
            ['2.2 Highly available and fault-tolerant architectures', '{{lesson:m13-l2}}, {{lesson:m04-l1}}', '{{lesson:m06-l3}}, {{lesson:m05-l4}}, {{lesson:m07-l2}}'],
            ['3.1 High-performing storage', '{{lesson:m06-l1}}, {{lesson:m06-l6}}', '{{lesson:m05-l2}}'],
            ['3.2 High-performing, elastic compute', '{{lesson:m05-l1}}, {{lesson:m08-l1}}', '{{lesson:m10-l2}}, {{lesson:m10-l4}}'],
            ['3.3 High-performing databases', '{{lesson:m07-l1}}, {{lesson:m07-l2}}', '{{lesson:m07-l4}}, {{lesson:m07-l7}}, {{lesson:m07-l8}}'],
            ['3.4 High-performing networks', '{{lesson:m03-l1}}, {{lesson:m03-l2}}', '{{lesson:m03-l6}}, {{lesson:m04-l3}}'],
            ['3.5 Data ingestion and transformation', '{{lesson:m09-l3}}, {{lesson:m09-l4}}', '{{lesson:m13-l6}}'],
            ['4.1 Cost-optimised storage', '{{lesson:m06-l2}}, {{lesson:m01-l4}}', '{{lesson:m13-l5}}'],
            ['4.2 Cost-optimised compute', '{{lesson:m05-l5}}, {{lesson:m08-l6}}', '{{lesson:m13-l5}}'],
            ['4.3 Cost-optimised databases', '{{lesson:m07-l8}}, {{lesson:m07-l1}}', '{{lesson:m07-l4}}, {{lesson:m13-l5}}'],
            ['4.4 Cost-optimised networks', '{{lesson:m03-l4}}, {{lesson:m03-l5}}', '{{lesson:m13-l5}}']
          ] },
          `### 4. The design review mock (45 minutes)

Take the break first. Then open the design review mock interview above. It plays the interviewer, gives the time for each section and holds the 1–4 rubric from the brief: correctness, depth (the "why"), trade-offs, security and cost awareness, and communication.

- **Record yourself.** Phone audio is enough. You will score the recording, not your memory of it.
- **Draw before you talk.** Spend the first five minutes on a box diagram on paper: users, edge, network, compute, data, events, operations, recovery Region.
- **Lead with requirements and numbers.** Stores, cities, festival peak, RPO and RTO per component, data in India, team size, cost per 1,000 orders. Then the services.
- **Give every decision its price.** For each layer, say what you chose, why, and what you gave up. "We accepted X because Y" is the sentence interviewers listen for.
- **Use your own evidence.** The lab drill's measured RTO and RPO, your cost per 1,000 orders and your Well-Architected risks beat any textbook number.`,
          `### 5. Score it and close the course (15 minutes)

Play the recording back and score each rubric criterion from 1 to 4, with one sentence of evidence for each. Rewrite your two weakest answers in writing, then compare them with the model answer below. Then finish the paperwork that makes the course pay off: put the drill results, the cost per 1,000 orders and the risk register into the P3 README, and add the revision sessions from the debrief to your plan.`
        ],
        checklist: [
          'Sat the practice exam in one sitting with a 130-minute timer, no notes and no other tabs, and answered every question',
          'Recorded the score per domain and ran the debrief with your own numbers: revision order by weight × share missed',
          'Logged every missed question with its task statement and one cause (knowledge, keyword, second-guess, time)',
          'Planned one session per weak task statement and a date for the second practice exam; booking only at 80% or more on both',
          'Ran the 45-minute design review mock with a timer and a recording, and drew the architecture before speaking',
          'Opened with requirements and numbers (stores, festival peak, RPO and RTO per component, data in India, cost per 1,000 orders) before naming services',
          'Gave at least one trade-off per layer: edge, network, compute, order API, data, events, delivery, observability, security, recovery',
          'Walked through failures: an AZ, the Region (with the drill\'s measured RTO and RPO), a bad deploy, a poison message, corrupted data',
          'Named what bills by the hour, what bills per request, and the biggest lever on cost per 1,000 orders',
          'Self-scored the five rubric criteria from 1 to 4 with evidence, and rewrote the two weakest answers'
        ],
        model: `### A model design review of KiranaLoop (about 40 minutes spoken)

Your numbers come from your own labs; where this answer quotes a measured value, replace it with yours.

**Requirements and assumptions (first 3 minutes).** "KiranaLoop takes orders from about 20,000 kirana stores in Pune, Hyderabad and Bengaluru for regional distributors. I designed for six things. Orders must never oversell stock and must survive payment failures. Festival sales bring 20 times normal traffic. The order API may lose at most 15 minutes of orders and must be back within an hour; the storefront within 15 minutes. Data stays in India. A team of a few engineers runs it, so managed and serverless services come first. And cost per 1,000 orders is a number the business sees every month."

**The architecture, layer by layer.**

| Layer | What runs | Why | What we gave up |
| --- | --- | --- | --- |
| Edge | CloudFront in front of the private storefront bucket (origin access control) and \`/api/*\` to \`kl-alb\` with a secret origin header; a WAF rate-based rule; Route 53 | Edge caching, free origin fetches, no direct path to the bucket or the ALB, a limit per IP address | Mobile carriers put many stores behind one address, so the rate limit and its key come from traffic data, not a guess |
| Network | \`kl-vpc\` \`10.20.0.0/16\` in two AZs: public, private (app) and isolated (data) subnets; no NAT gateway; gateway endpoints for S3 and DynamoDB, interface endpoints for ECR, Logs and Systems Manager | No inbound path to compute, no NAT hours or processing charges | Interface endpoints bill per AZ per hour; a third-party API would bring a NAT gateway back |
| Compute | The Java 25 catalogue service on ECS Fargate (arm64, 0.5 vCPU, 1 GB), two tasks on Fargate and extra tasks on Fargate Spot, the circuit breaker with rollback, scaling on CPU | No servers or SSH, per-second billing, Graviton prices | Spot tasks can be reclaimed at two minutes' notice (the service handles SIGTERM); Fargate costs more per vCPU than well-packed EC2, which Module 5 ran first |
| Order API | HTTP API \`kl-orders-api\` with Cognito JWTs; Java 25 Lambda \`kl-place-order\` with SnapStart and priming; an \`Idempotency-Key\` on every POST; the Standard workflow \`kl-order-saga\` (reserve stock, mock UPI payment, confirm, with compensation) | Pay per request through spikes; a retried request returns the same order; every saga step runs once and can be undone | Java cold starts need SnapStart; Standard state transitions are the largest variable cost per order |
| Data | DynamoDB \`kl-orders\`: one table, keys from the access patterns, GSI1 by order ID, sparse GSI2 for low stock; on-demand with a throughput cap; PITR; one transaction writes the order, the stock decrements and the idempotency record. RDS for PostgreSQL for reports, a Valkey cache for the catalogue, S3 for images and invoices | Known access patterns at any volume, conditional writes that stop overselling, SQL where the questions change | No ad hoc queries on orders; reports lag behind by minutes |
| Events | \`OrderPlaced\` on \`kl-orders-bus\` (EventBridge), one rule and one SQS queue per consumer (inventory, notifications, analytics), each with a DLQ; an archive for replays | Consumers fail and scale independently; a poison message parks in its DLQ | At-least-once delivery, so every consumer is idempotent |
| Delivery | CDK in Java (\`KlNetwork\`, \`KlData\`, \`KlApi\`, \`KlAsync\`), unit tests and cdk-nag; GitHub Actions with OIDC and no stored keys; a reviewer approves production; the diff fails on destructive changes; a daily drift check | Any environment, including the recovery Region, is rebuilt from code that was reviewed and tested | Strong cross-stack references lock stacks, so consumers use weak ones; the team must know the CDK |
| Observability | JSON logs carrying \`orderId\` and \`traceId\`; \`OrdersPlaced\` as EMF; alarms on symptoms (saga p99, API 5xx and p99, DLQ depth) behind a composite alarm; OpenTelemetry traces; the \`kl-orders\` dashboard; 7-day retention | Alarms page people for what stores feel; a trace finds the slow span | Trace and log volume cost money at scale, so sampling and retention are decisions |
| Security | One role per function, granted by the CDK; \`alias/kl-app\` and the rotated secret \`kl/orders/db\`; GuardDuty; Config rules and Security Hub CSPM for posture; an organisation with SCPs and RCPs as the target (Paid plan) | Least privilege, encryption, and detection measured, not assumed | Today's single Free plan account cannot have cross-account guardrails or backup copies |
| Recovery | Pilot light in ap-south-2: a global table replica, S3 Replication to \`kl-storefront-dr-<suffix>\` behind a CloudFront origin group, the API stack deployed but idle, AWS Backup copies in a locked vault | RPO of seconds and RTO of tens of minutes, for little more than backup storage, because the API is serverless | Switching the API over needs a human decision and a runbook, and that decision is the largest part of the RTO |

**Failure walk-through (the interviewer will push here).**

- *An AZ fails.* Nothing to do: two AZs for the ALB and the tasks; DynamoDB, S3 and Lambda are Regional. ARC zonal shift can move load balancer traffic away from a sick AZ, at no charge.
- *Mumbai is impaired.* The storefront fails over by itself: the origin group retries GETs on the Hyderabad bucket when Mumbai returns an error. The order API fails over by runbook: switch the Hyderabad stack on, point the API's failover record or the clients at ap-south-2, and watch the probe. "In my drill the storefront kept answering throughout, the orders were back after the measured RTO, and the measured RPO was a few seconds. Orders written after the recovery point must be re-entered, which is why the probe writes known order IDs."
- *A bad deploy.* The circuit breaker rolls the tasks back; Lambda versions behind an alias allow a fast switch back; the pipeline's diff stops destructive changes before they happen.
- *The payment gateway is slow.* The saga's p99 alarm fires while the API's latency stays flat, because the payment runs after the 201.
- *A poison message.* It parks in the consumer's DLQ after its retries; we fix the bug, then redrive.
- *Someone deletes orders by mistake.* The global table copies the delete within a second, so we restore with PITR into a new table and copy the items back; AWS Backup covers older points.

**Cost.** Two kinds of cost matter. The things that bill by the hour whether or not stores order are the ALB and its public IPv4 addresses, the interface endpoints, the Fargate tasks, the alarms and the dashboard. Everything else bills per request. Per order, the saga's state transitions, Lambda time and DynamoDB writes dominate. "Our cost per 1,000 orders is ₹… at … orders a month, and it falls as volume grows, because the fixed part is shared by more orders." The DR standby costs about as much as the backups, because nothing in Hyderabad runs until we need it. What I watch weekly: Cost Explorer by usage type and by the \`component\` tag, plus Cost Optimization Hub. Commitments come only after rightsizing, for the steady floor.

**What I would change next, from the risk register.** Move to an organisation on the Paid plan: separate prod, dev, security and backup accounts, \`kl-region-guardrail\` and \`kl-protect-audit\` as SCPs, and a data-perimeter RCP. Copy backups to a separate account. Automate the API failover decision with health checks, so a human confirms instead of starting it. Load-test the festival peak at 20 times normal traffic. And run the DR drill twice a year, recording each result as a new Well-Architected milestone.

**Likely follow-ups.**

- *Why not active/active?* Stock is a shared counter. Writes in two Regions would need a home Region per store or conflict handling, and the business accepts 15 minutes of RPO and an hour of RTO. Active/active would double the always-on cost to buy a recovery time nobody asked for.
- *Why DynamoDB and not Aurora for orders?* The access patterns are known, festival spikes are 20 times normal, and conditional writes and transactions stop overselling at any volume. Reports, whose questions change every quarter, get PostgreSQL.
- *What would break first at 20 times traffic?* Lambda's concurrency quota and the saga's transition cost, then the rate-based rule's limit. We raise the quota in advance and load-test.
- *How do you know the backups work?* AWS Backup restore testing restores on a schedule and deletes the result, and the drill restores for real.

**Why this answer scores well.** Requirements come before services. Every layer has a reason and a price. Failure is described with measured numbers, and cost is stated per unit of business. The ending names what is still weak, with a plan.`
      }
    }
  });
})();
