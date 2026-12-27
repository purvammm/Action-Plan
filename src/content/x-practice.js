/* Interview practice (task xprac): mock interviews, scenario and troubleshooting drills, design exercises
   and behavioural (STAR) prompts, from brief A10. Grounded in Modules 1–13 (node tools/outline.mjs mNN);
   facts, quotas and sources in research/modules/xprac.md. Prices appear only as {{price:…}} and {{cost:…}} tokens.
   Parts, in load order: mocks, drills, designs, behavioural prompts (one COURSE.add… call each). */

// ------------------------------------------------------------------ part 1: mock-interview formats
COURSE.addMocks([
  {
    id: 'mock-cloud-engineer',
    title: 'Cloud engineer technical interview',
    minutes: 45,
    intro: `A technical round for cloud engineer, cloud support and DevOps roles: 15 minutes of fundamentals, a 20-minute live troubleshooting scenario and a 10-minute design. It tests whether you know how AWS behaves, whether you debug in a sensible order, and whether you think about security and cost without being asked.

**How to run it.** With a partner: they read the prompts, reveal each piece of evidence in the troubleshooting section only when you ask for it, and stop you when a time box ends. Alone: start a 45-minute timer, read each prompt, answer aloud, record the session on your phone and score the recording the next day, not straight after. Bring a blank sheet for diagrams and nothing else.

**Scoring.** Score each of the five criteria from 1 to 4 using the rubric. Aim for 3 or more on every criterion; any 2 is the thing to practise next. The fundamentals prompts all have model answers in the question bank, and the ten scenario drills (drill-01 to drill-10) work as replacement troubleshooting scenarios, with their hints as the evidence cards.`,
    sections: [
      {
        name: 'Fundamentals',
        minutes: 15,
        prompts: [
          'Interviewer: pick five of the questions below, give about three minutes to each, and ask one "why?" or "how would you check that?" after every answer.',
          'What makes a subnet public? What else does an instance in it need before anyone on the internet can reach it?',
          'Security groups and network ACLs: which one is stateful, what does that change in the rules you write, and give a case where only a NACL can help.',
          'An IAM role has a trust policy and a permissions policy. What does each decide? Which one did `kl-github-deploy` need so that only the `main` branch of `purvammm/kiranaloop-platform` can assume it?',
          'Whose permissions does an S3 presigned URL carry, and what can make it stop working before its own expiry time?',
          'Gateway endpoint or interface endpoint: how do they differ in cost, in scope and in DNS? Which services can use a gateway endpoint?',
          'How does an Auto Scaling group decide that an instance is unhealthy, and what does it do next? What changes when the group uses ELB health checks?',
          'A Lambda function reads from an SQS queue and fails on the seventh message of a batch of ten. What happens to the other nine, and what would you change?',
          'Which alarms would you put on a customer-facing API such as `kl-orders-api`, and which of them should wake someone up at 2 a.m.?',
          'Your AWS bill doubled this month. What do you open first, and what do you group by?',
          'Listen for: a direct first sentence, then the mechanism (route tables, stateful tracking, signatures, visibility timeouts), a KiranaLoop example and one check the candidate would run. Correct defaults and limits matter more than breadth.'
        ]
      },
      {
        name: 'Live troubleshooting',
        minutes: 20,
        prompts: [
          'Interviewer, read aloud: "It is 10:05 on the first morning of the Diwali sale. Since about 09:40 the KiranaLoop app shows an error on roughly one product-list request in five, and the catalogue pages are slow. Nothing was deployed today. You have read-only access to the console and the CLI in ap-south-1. Walk me through what you do." Then reveal the cards below only when the candidate asks for that evidence.',
          'Card, if asked what changed: no deployments. CloudTrail (only if asked for it by name) shows `ReplaceNetworkAclEntry` on the network ACL of `kl-private-1b` at 09:38, made by a `kl-developer` role session.',
          'Card, if asked for load balancer metrics: on `kl-alb`, `HealthyHostCount` fell from 4 to 2 at 09:40; `HTTPCode_ELB_5XX_Count` climbs with traffic from 10:00; `TargetResponseTime` p99 on the remaining targets is 4 seconds, against 180 ms yesterday.',
          'Card, if asked for target health: both targets in `ap-south-1b` are `unhealthy` with reason `Target.Timeout`; the two in `ap-south-1a` are `healthy`. New tasks that ECS starts in `ap-south-1b` turn unhealthy within two minutes.',
          'Card, if asked for ECS service events: every few minutes, "service kl-catalogue … failed ELB health checks", always for tasks in `ap-south-1b`. Tasks in `ap-south-1a` run at 95% CPU.',
          'Card, if asked for application logs from a task in `ap-south-1b`: the service starts, listens on 8080, and logs every `GET /health` from the load balancer with status 200.',
          'Card, if asked for the network ACL or flow logs: the ACL of `kl-private-1b` allows inbound TCP 8080 from `10.20.0.0/23`; its only outbound rule allows TCP 443 to `0.0.0.0/0`. Flow logs on a task\'s interface show ACCEPT for packets from the load balancer\'s addresses to port 8080 and REJECT for packets from port 8080 back to their ports above 1024.',
          'Candidate, in order: restate the symptom and ask about scope (one AZ or both, which paths, since when); give two or three hypotheses; ask for evidence one piece at a time and say what each result rules in or out; name the root cause; give the fix and how you confirm it worked; then prevention.',
          'Probe near the end: "The health checks reach the task and the task answers 200. Why does the load balancer still see a timeout?" and "What would you tell the sale war room in one sentence right now?"',
          'Listen for: noticing that the failures belong to one Availability Zone; reading `Target.Timeout` as dropped packets, not a broken application; connecting "the request arrives and the 200 is logged" with a stateless NACL that blocks the return traffic to ephemeral ports; restoring the outbound rule for TCP 1024-65535 to the public subnets; scaling `kl-catalogue` in `ap-south-1a` as a stopgap; and prevention through infrastructure as code with drift detection, a per-AZ `UnHealthyHostCount` alarm and least-privilege edit rights on network ACLs.'
        ]
      },
      {
        name: 'Design',
        minutes: 10,
        prompts: [
          'Interviewer, read aloud: "KiranaLoop\'s Java services run in private subnets in two Availability Zones with no internet route. They now need S3, DynamoDB and Secrets Manager, plus one distributor\'s stock API on the internet. Sketch the egress design, say what it costs a month, and tell me what you would refuse to allow."',
          'Follow-up: "Finance asks you to cut the egress bill in half. What do you change, and what do you give up?"',
          'Follow-up: "Security asks how you would stop data leaving to buckets in other accounts through your S3 endpoint. Answer in one minute."',
          'Listen for: free gateway endpoints for S3 and DynamoDB in every private route table; an interface endpoint for Secrets Manager in both AZs with private DNS and a security group allowing 443 from the app tier; NAT only for the distributor API, one zonal NAT gateway per AZ or a regional NAT gateway, with the cost of hours and processed GB said aloud; endpoint policies limited to KiranaLoop\'s own buckets; and egress allowed only to the partner, for example through a proxy or AWS Network Firewall if the candidate knows it, or at least a named trade-off.'
        ]
      }
    ],
    rubric: [
      { criterion: 'Correctness', levels: [
        '1: States wrong facts or guesses as facts: "a NAT gateway lets the internet reach my private instances", "security groups need a rule for the return traffic".',
        '2: Mostly right, with a slip that would mislead a teammate: the right components, but a wrong default or a reversed rule, such as "the NACL return rule needs port 443 inbound".',
        '3: Right and precise about what was asked, naming the real setting, metric or log field: "the targets in ap-south-1b fail with Target.Timeout, so packets are being dropped, not refused".',
        '4: Right, precise and self-checking: gives defaults and limits accurately ("five checks 30 seconds apart before a target is healthy"), separates what they know from what they would confirm, and corrects themselves aloud when evidence contradicts a guess.'
      ] },
      { criterion: 'Depth (the "why")', levels: [
        '1: Recites steps with no reasons: "I would check the security group, then the NACL, then the route table."',
        '2: Gives reasons for some steps, mostly when prompted.',
        '3: Explains the mechanism behind each step unprompted: why a stateless NACL needs the ephemeral port range, why a timeout points at dropped packets rather than an application error.',
        '4: Uses mechanisms to narrow the search: "the 200 is logged but never arrives, so the request path works and the return path does not; that rules out the security group, which is stateful, and points at the NACL".'
      ] },
      { criterion: 'Trade-offs', levels: [
        '1: One answer for everything and no alternatives.',
        '2: Names an alternative but cannot say when it wins.',
        '3: Compares two or three options on what matters here (cost, blast radius, effort, reversibility) and picks one.',
        '4: Picks deliberately and says what would change the choice: "one NAT gateway per AZ doubles the hourly charge but removes the cross-AZ dependency; for a payment-adjacent path that is worth it".'
      ] },
      { criterion: 'Security and cost awareness', levels: [
        '1: Fixes things by opening them up ("allow all traffic in the NACL", "give the role AdministratorAccess") or ignores what a fix costs.',
        '2: Mentions security or cost only when asked.',
        '3: Keeps least privilege in every fix and puts a rough price on hourly and per-GB items unprompted.',
        '4: Treats both as design inputs: narrows rules to security group references and exact port ranges, names the bill line a change affects (NAT processing, interface endpoint hours), and adds a guardrail so the problem cannot come back silently.'
      ] },
      { criterion: 'Communication', levels: [
        '1: Long silences or a stream of guesses; the interviewer cannot follow the plan.',
        '2: Understandable but unstructured; jumps between layers and repeats checks.',
        '3: States the plan first, works through it in order, summarises findings and asks clarifying questions.',
        '4: Drives the conversation: restates the problem, gives a plan, thinks aloud in short steps, checks in with the interviewer and closes with root cause, fix and prevention in under a minute.'
      ] }
    ]
  },
  {
    id: 'mock-sa-design',
    title: 'Solutions architect design interview',
    minutes: 60,
    intro: `The design round of a solutions architect loop: one open problem, explored in a fixed order (requirements and assumptions, architecture, scaling, failure, security, cost), then the interviewer's own follow-ups. Interviewers listen for requirements before boxes, numbers before services, and trade-offs said out loud.

**How to run it.** With a partner, who plays the product owner and answers only from the facts in the first section, and keeps the time boxes. Alone, read the facts first, then answer each section aloud against a timer with a sheet of paper for the diagram, and record yourself. Any of the five design exercises (design-01 to design-05) works as a replacement problem; their model answers show the depth to aim for.

**Scoring.** Score the five criteria from 1 to 4. A design that is correct but never mentions cost or failure cannot score above 2 on those criteria, however neat the diagram.`,
    sections: [
      {
        name: 'Requirements and assumptions',
        minutes: 8,
        prompts: [
          'Interviewer, read aloud: "KiranaLoop wants live delivery tracking. Delivery vans of our distributors send their position from the driver\'s phone. Store owners should see where their van is and when it will arrive; distributors want to replay any van\'s route; operations want to know when a van has stopped for too long. Design it."',
          'Facts to give only when asked: 2,500 vans today, 10,000 in the festival season; one position every 10 seconds while moving (about 200 bytes); phones on 4G with dead spots of up to 15 minutes; up to 5,000 store owners watching a map at the morning peak, refreshing every 15 seconds; replay for 90 days, then delete; an alert when a van stands still for more than 20 minutes inside its delivery slot; a team of four Java developers; data stays in ap-south-1; the legal team treats a van\'s position as the driver\'s personal data.',
          'Candidate: which questions do you ask before drawing anything? Then state your numbers: messages a second today and in the season, bytes a day, map reads a second.',
          'Which requirements are hard limits and which would you negotiate (for example, is a 30-second-old position acceptable on the map)?',
          'Listen for: about 250 positions a second today and 1,000 in the season; roughly 4 GB of raw positions a day today; about 330 map reads a second at the peak; questions about freshness, ordering, the cost ceiling, the phones\' behaviour after a dead spot and who may see which van.'
        ]
      },
      {
        name: 'Architecture',
        minutes: 12,
        prompts: [
          'Draw the path from a van\'s phone to the store owner\'s map, and from the phone to the 90-day replay.',
          'Why that ingestion service rather than the alternatives: an HTTP API writing to SQS, Kinesis Data Streams, or Lambda writing straight to DynamoDB?',
          'Where do you keep the latest position of each van, and where do you keep the history? Why not one store for both?',
          'How does the "stopped for 20 minutes" alert work without scanning every van every minute?',
          'Listen for: authenticated ingestion through API Gateway; a stream or queue that absorbs bursts after dead spots; one item per van for the latest position (keyed by van, overwritten, read by store and slot); history as compressed batches in S3 through Firehose or as items with TTL, with the cost of each said aloud; the alert computed when a position arrives (compare with the stored last-moved time) plus a scheduled check for vans that send nothing at all.'
        ]
      },
      {
        name: 'Scaling',
        minutes: 8,
        prompts: [
          'The festival season brings 10,000 vans. What breaks first, and what do you change before it does?',
          'How do you partition the stream or the table so that one busy distributor cannot slow down the others?',
          'How do 5,000 store owners refreshing every 15 seconds reach your data without hammering the database?',
          'Listen for: shard or partition counts derived from the message rate (with the per-shard or per-partition limits named), van ID as the key so each van\'s positions stay in order, write coalescing (store the latest position only when the van has moved), and caching or pushing map updates instead of polling a table.'
        ]
      },
      {
        name: 'Failure',
        minutes: 8,
        prompts: [
          'A van leaves a dead spot and sends 90 buffered positions at once, out of order. What happens in your design?',
          'One malformed message makes the consumer fail every time. What happens to the messages behind it?',
          'An Availability Zone fails. Then the Region fails. What do the store owners see in each case, and what data do you accept losing?',
          'Listen for: event time carried in each message and late positions written to history but never allowed to overwrite a newer latest position (a conditional write on the timestamp); bisecting a failing batch, a DLQ or on-failure destination and an alarm on it; managed services that already span AZs; and an honest RPO for positions (minutes are acceptable here) that does not justify a second Region on day one.'
        ]
      },
      {
        name: 'Security',
        minutes: 8,
        prompts: [
          'How does a driver\'s phone authenticate, and how do you make sure a store owner sees only the van delivering to their store?',
          'Positions are personal data. How do you protect them in transit, at rest and over time, and who may run a replay?',
          'A driver\'s token is stolen and used to flood the API with fake positions. What limits the damage?',
          'Listen for: Cognito user pools (or the existing `kl-store-users` pool and a separate one for drivers) with JWT authorisers; authorisation from token claims, never from request parameters; TLS everywhere and KMS encryption at rest; TTL and S3 lifecycle rules that enforce the 90 days; replay behind a role with CloudTrail data events; per-client throttling and AWS WAF rate-based rules; and validation that a position belongs to the van in the token.'
        ]
      },
      {
        name: 'Cost',
        minutes: 8,
        prompts: [
          'Estimate the monthly cost of ingestion, processing, the latest-position store, history and the map reads for 2,500 vans. Say your assumptions.',
          'Which line is the largest, and what is the cheapest change that cuts it?',
          'What does the 10,000-van season add for its two months?',
          'Listen for: arithmetic from the message rate (about 650 million positions a month today), request-priced services multiplied out, the observation that writing every position to DynamoDB costs far more than batching history into S3, a cost per van per month, and a plan to measure the real figures with the Pricing Calculator and Cost Explorer tags.'
        ]
      },
      {
        name: 'Interviewer follow-ups',
        minutes: 8,
        prompts: [
          'Why not run all of this on two EC2 instances with a database? When would that be the better answer?',
          'You have two weeks and two developers. What do you build first, and what do you leave out?',
          'Which of your decisions would be hardest to reverse in a year, and how would you know you got it wrong?',
          'What would you monitor on day one, and which alarm pages a person?',
          'Listen for: honest cases where a simpler design wins (low traffic, a team that already runs servers), a thin first release (ingest, latest position, map) with history and alerts next, one-way doors named (the partition key, the data retention promise), and alarms on ingestion lag, consumer errors and DLQ depth.'
        ]
      }
    ],
    rubric: [
      { criterion: 'Correctness', levels: [
        '1: Components that cannot do the job, or numbers off by orders of magnitude: "one shard will take every van" with no arithmetic, or a Scan to draw the map.',
        '2: Works on paper, with one or two wrong facts (a quota, a default, a size limit) that the candidate does not notice.',
        '3: Meets every stated requirement, shows the arithmetic (250 positions a second, about 4 GB a day) and uses each service within its real limits.',
        '4: Correct and checked as they go: verifies numbers aloud, names the quota they would confirm and where, and changes the design when a number does not fit.'
      ] },
      { criterion: 'Depth (the "why")', levels: [
        '1: Names services without saying what each does in this design.',
        '2: Explains the main path, but answers "why this service?" with a feature list rather than the requirement it meets.',
        '3: Ties each component to a requirement and explains the mechanism behind it: partition keys and ordering, TTL expiry, how a conditional write rejects a stale position.',
        '4: Follows mechanisms two steps out: what happens to ordering, duplicates and cost when the mechanism is pushed by the festival season or a dead spot.'
      ] },
      { criterion: 'Trade-offs', levels: [
        '1: One option, defended as the best.',
        '2: Lists alternatives but picks by preference: "I like Kinesis".',
        '3: Compares two credible options against the requirements (freshness, cost, operational load for a team of four) and chooses.',
        '4: Chooses, says what was given up, and names the signal that would reverse the decision: "if distributors start running interactive replays all day, history moves from S3 files to a store built for time-series queries".'
      ] },
      { criterion: 'Security and cost awareness', levels: [
        '1: No authentication story; cost never mentioned.',
        '2: IAM and encryption in general terms; cost only when asked.',
        '3: Per-user authorisation (a store owner sees only their van), encryption and retention handled; a monthly estimate with the largest line identified.',
        '4: Security and cost shape the design: least-privilege roles per component, personal data minimised and deleted on schedule, a cost per van per month, and the cheapest change that meets the target.'
      ] },
      { criterion: 'Communication', levels: [
        '1: Starts drawing before understanding the problem; hard to follow.',
        '2: Clear in parts, but the interviewer has to pull the structure out.',
        '3: Requirements, numbers, diagram, then deep dives in order, checking in at each stage.',
        '4: Runs the session: states assumptions, keeps to the time boxes, invites challenge, and closes with the decisions taken and the open risks.'
      ] }
    ]
  },
  {
    id: 'mock-behavioural',
    title: 'Behavioural interview with STAR stories',
    minutes: 30,
    intro: `A behavioural round: three stories from your projects (an outage you prevented, a cost you cut, a disagreement on design), a short story about a mistake, and your questions. Each story uses STAR: the **Situation** in two or three sentences, your **Task**, the **Actions** you took (most of the time goes here), and the **Result** with a number, followed by what you learnt. Amazon's own interview advice describes behavioural questions answered in this form, with specific data, recent examples and "I" rather than "we".

**Where the stories come from.** Your portfolio projects are real work: you built, tested and measured them (P1 storefront, P2 orders, P3 platform). Say plainly that a story comes from a portfolio project, and never present a lab as production at an employer. A story from your current job works too: describe your own actions and leave out client names and internal systems. The behavioural prompts (star-01 onwards) show how to turn each project into a story.

**The Leadership Principles style variant.** Interviewers at Amazon ask behavioural questions phrased around its sixteen Leadership Principles and probe each story with several follow-ups. To practise that style, ask the variant wording in each section instead of the plain one, and expect two or three follow-ups per story. The principle names below are spelt as on Amazon's official Leadership Principles page.

**Scoring.** Score the five criteria from 1 to 4. A story with no number in its result cannot score above 2 on correctness.`,
    variant: `Run the same 30 minutes, but ask only the "Leadership Principles style" wording in each story section, one principle per story, and follow every answer with at least two probes: "What exactly did you do?", "What data did you have?", "What would you do differently?" Prepare one story for each of these principles first: Ownership, Dive Deep, Frugality, Insist on the Highest Standards, Have Backbone; Disagree and Commit, Earn Trust, Learn and Be Curious, Bias for Action, Deliver Results. The full list of sixteen, with Amazon's own description of each, is on the official page: [Amazon Leadership Principles](https://www.aboutamazon.com/about-us/leadership-principles).`,
    sections: [
      {
        name: 'Opening',
        minutes: 3,
        prompts: [
          'Tell me about yourself in two minutes, and why you want to work on cloud systems.',
          'Listen for: the present role in one sentence, one project with a measured result, the reason for this move, and no list of every technology used.'
        ]
      },
      {
        name: 'An outage you prevented',
        minutes: 8,
        prompts: [
          'Tell me about a time you prevented an outage, or caught a failure before users saw it.',
          'Leadership Principles style variant (Ownership): "Tell me about a time you took responsibility for a problem that was not strictly part of your task."',
          'Alternative variant (Insist on the Highest Standards): "Tell me about a time you refused to accept a result that others thought was good enough."',
          'Probes: How did you know it would have failed? What exactly did you change? How did you prove the fix? What stops it from happening again?',
          'Listen for: a concrete risk (for example 5xx errors during an instance refresh in P1, or an alarm that never fired in P3), the evidence that showed it, the candidate\'s own actions, a measured result (zero 5xx in a 5-minute load test at 50 requests a second; an alarm proven by fault injection) and the guardrail left behind.'
        ]
      },
      {
        name: 'A cost you cut',
        minutes: 8,
        prompts: [
          'Tell me about a time you reduced the cost of something you built or ran.',
          'Leadership Principles style variant (Frugality): "Tell me about a time you achieved a goal with fewer resources than you expected to need."',
          'Probes: How did you find where the money went? What did the change cost in effort or risk? How much did it save, and how do you know?',
          'Listen for: a measured before and after (a NAT gateway replaced by endpoints, an hourly cost per environment, a cost per 1,000 orders), the tool used to find it (Cost Explorer, the cost estimator, tags), what was traded away, and a budget or alarm that keeps the saving.'
        ]
      },
      {
        name: 'A disagreement on design',
        minutes: 8,
        prompts: [
          'Tell me about a time you disagreed with a design decision.',
          'Leadership Principles style variant (Have Backbone; Disagree and Commit): "Tell me about a time you challenged a decision, and what you did once it was made."',
          'Alternative variant (Earn Trust): "Tell me about a time you had to tell someone that their approach would not work."',
          'Probes: What was their reasoning? What data did you bring? What did you concede? If the decision went against you, how did you commit to it?',
          'Listen for: respect for the other view stated fairly, data rather than opinion (a measured cold start, a cost table, a failure test), a decision reached and recorded (an ADR), and full commitment afterwards, including when the candidate lost the argument.'
        ]
      },
      {
        name: 'Close',
        minutes: 3,
        prompts: [
          'Tell me, in under a minute, about a mistake you made and what you changed afterwards.',
          'Leadership Principles style variant (Earn Trust): "Tell me about a time you were wrong and had to say so."',
          'What would you like to ask me?',
          'Listen for: a real mistake owned without excuses, the fix and the process change, then one or two thoughtful questions about the team\'s on-call, design reviews or how success is measured.'
        ]
      }
    ],
    rubric: [
      { criterion: 'Correctness (answers the question, true and specific)', levels: [
        '1: Answers a different question, or describes what they would do ("I would…") instead of something that happened.',
        '2: A real story, but vague: no dates, no numbers and "we" throughout, so the interviewer cannot tell what the candidate did.',
        '3: A real, recent story that answers the prompt, with the candidate\'s own actions and at least one number in the result.',
        '4: Specific and checkable: names the project, the metric before and after and when it happened, and owns the part that went wrong as readily as the part that went right.'
      ] },
      { criterion: 'Depth (the "why")', levels: [
        '1: Lists events with no reasons.',
        '2: Reasons appear only when probed, and stay general: "it was best practice".',
        '3: Explains why each action was chosen, with the technical detail behind it: the alarm threshold, the policy condition, the test that proved the fix.',
        '4: Survives three levels of "why?" with evidence: what they measured, what they ruled out and why the action addressed the cause rather than the symptom.'
      ] },
      { criterion: 'Trade-offs', levels: [
        '1: Presents the action as the only possible one.',
        '2: Mentions an alternative without saying why it lost.',
        '3: Explains the options considered and what was given up: time, money, scope or risk.',
        '4: Shows judgement under constraint: how the trade-off was agreed with others, and what they would choose now with hindsight.'
      ] },
      { criterion: 'Security and cost awareness', levels: [
        '1: Absent, or the story presents a risky shortcut as a win: "I gave the role admin rights and it worked".',
        '2: Mentioned in passing.',
        '3: Where the story touches them, names the risk or the money involved: blast radius, a policy narrowed, a cost per hour or per 1,000 orders.',
        '4: Treats them as part of the result: the improvement or saving is measured and protected from regressing by a guardrail, an alarm or a test.'
      ] },
      { criterion: 'Communication', levels: [
        '1: Rambles past five minutes or stops after one sentence; no structure.',
        '2: Recognisable STAR, but the situation takes half the time and the result is an afterthought.',
        '3: STAR in two to three minutes, mostly on actions, ending with a result and a lesson, in the first person.',
        '4: Crisp and adaptable: a one-line headline first, direct answers to follow-ups, and stories that stay distinct from each other.'
      ] }
    ]
  },
  {
    id: 'mock-kl-design-review',
    title: 'Design review of the KiranaLoop platform',
    minutes: 45,
    intro: `The course-final checkpoint: a 45-minute design review of the KiranaLoop platform you built in projects P1, P2 and P3, run like the review a team holds before a system goes live, or the presentation round of a solutions architect loop. You present for five minutes, then a reviewer works through networking, compute, data, events, infrastructure as code, observability, disaster recovery and cost, five minutes each.

**Bring:** your architecture diagram, the ADRs, the Well-Architected risk register ({{lesson:m13-l1}}), the DR drill results with measured RPO and RTO ({{lesson:m13-l2}}), the cost report ({{lesson:m13-l5}}), and the test results from the projects (the oversell test, the load test, the alarm fault injections).

**How to run it.** A reviewer (a friend, a colleague, or you, reading the prompts aloud to yourself) asks the prompts in each section and moves on when the five minutes end, even mid-answer. Record the session. If a section runs short, the reviewer picks the prompts marked by the "Listen for" line as most important.

**Scoring.** Score each criterion from 1 to 4 straight after the session, then again the next day from the recording, and keep the lower score. The checkpoint is passed with 3 or more on every criterion. Any 2 names the lesson to revisit before your first real interview.`,
    sections: [
      {
        name: 'Overview',
        minutes: 5,
        prompts: [
          'In five minutes, walk me from a store owner tapping "Place order" to a confirmed order, an invoice in S3 and a notification. Use your diagram.',
          'Which three decisions shaped the platform most, and where are they recorded?',
          'Listen for: the request path in order (CloudFront and AWS WAF, `kl-orders-api` with the Cognito JWT authoriser, `kl-place-order`, `kl-orders`, `kl-order-saga`, the outbox to `kl-orders-bus`, the three queues), each hop named once, and decisions tied to ADRs.'
        ]
      },
      {
        name: 'Networking and edge',
        minutes: 5,
        prompts: [
          'Why does `kl-vpc` have public, private and isolated subnets, and what is in each? What can reach the internet, and how?',
          'How does CloudFront keep `kl-storefront-<suffix>` private, and where does TLS end for the API and the catalogue?',
          'Prove that no instance or task can be reached from the internet. What evidence do you have?',
          'Listen for: only the load balancer in the public subnets; no NAT gateway, because gateway and interface endpoints carry the AWS traffic; origin access control with a bucket policy scoped to the distribution; ACM certificates on CloudFront and `kl-alb`; the `kl-alb-sg` to `kl-app-sg` to `kl-db-sg` chain; and the Reachability Analyzer result from the project.'
        ]
      },
      {
        name: 'Compute',
        minutes: 5,
        prompts: [
          'Why does the catalogue run on ECS with Fargate while `kl-place-order` runs on Lambda? Would you keep both choices at ten times the traffic?',
          'What happens to requests in flight during a deployment of `kl-catalogue`, and what stops a bad image from taking the service down?',
          'What did SnapStart change for `kl-place-order`, and what must your code do about it?',
          'Listen for: steady, long-lived request traffic versus spiky, short invocations with numbers; rolling deployments with health checks, the deregistration delay and the deployment circuit breaker with rollback; SnapStart restoring a snapshot of the initialised JVM, with uniqueness (random seeds, connections) handled in a restore hook and the measured cold-start change.'
        ]
      },
      {
        name: 'Data',
        minutes: 5,
        prompts: [
          'Walk me through the keys of `kl-orders`: how do you fetch a store\'s orders for a date, one order by ID, and the stores low on stock?',
          'How do 1,000 concurrent orders for 100 units of stock end with exactly 100 confirmed orders?',
          'Why is reporting on RDS for PostgreSQL and not on DynamoDB? How is each data store encrypted and backed up?',
          'Listen for: `PK`/`SK` with `STORE#…` and `ORDER#<date>#<id>`, `GSI1` for orders by ID and the sparse `GSI2` for low stock; conditional writes inside a transaction so stock never goes below zero, with the test result; relational reporting queries versus key-value access; customer managed KMS keys, PITR and AWS Backup.'
        ]
      },
      {
        name: 'Events and integration',
        minutes: 5,
        prompts: [
          'How does `OrderPlaced` reach the inventory, notification and analytics consumers, and why is it published from an outbox rather than by `kl-place-order`?',
          'The notification consumer fails for an hour. What happens to its messages, and how do you recover?',
          'An event is delivered twice. Which consumer would be harmed, and what prevents it?',
          'Listen for: the DynamoDB stream and the `kl-orders-outbox` pipe publishing to `kl-orders-bus`, rules to `kl-inventory-q`, `kl-notifications-q` and `kl-analytics-q`; retries, the `-dlq` queues with alarms and a redrive; and idempotent consumers that deduplicate on the business event ID with a conditional write.'
        ]
      },
      {
        name: 'Infrastructure as code and delivery',
        minutes: 5,
        prompts: [
          'How is the CDK app split into stacks, and why there?',
          'How does GitHub Actions deploy without an access key? What exactly does the trust policy of `kl-github-deploy` check?',
          'What do your unit tests and cdk-nag catch? Which findings did you suppress, and why?',
          'Listen for: `KlNetwork`, `KlData`, `KlApi` and `KlAsync` split by lifecycle and blast radius; OIDC with `sts:AssumeRoleWithWebIdentity` and conditions on `aud` and `sub` for the `main` branch of `purvammm/kiranaloop-platform`; assertions on security-relevant properties, snapshot tests used with care, and every suppression justified in writing.'
        ]
      },
      {
        name: 'Observability and operations',
        minutes: 5,
        prompts: [
          'Which alarms page a person, and how did you prove that each one fires?',
          'Show me how you found the slow payment in the project. Which signal pointed to it first?',
          'Walk me through the runbook for the order-confirmation latency alarm.',
          'Listen for: alarms on customer impact (API 5xx rate, p99 latency, DLQ depth) rather than on every metric, each proven by a fault injection; metrics in `KiranaLoop/Orders` and the `kl-orders` dashboard; a trace that shows where the time went; and a runbook with first checks, a safe mitigation and an escalation path.'
        ]
      },
      {
        name: 'Disaster recovery',
        minutes: 5,
        prompts: [
          'State the RPO and RTO for orders and for the storefront, and how you measured them in the drill.',
          'What already runs in ap-south-2, what is created during a failover, and who decides to fail over?',
          'A bad deployment deletes 2,000 orders and the deletes replicate to Hyderabad within seconds. How do you get them back?',
          'Listen for: targets set per component and measured numbers from the drill (an RTO of 15 minutes or less); a pilot light with data replicated (global table, S3 Replication) and the application deployed but idle; a human decision with a runbook that never needs the failed Region; and the point that replicas are not backups, so recovery comes from PITR or AWS Backup copies in a locked vault.'
        ]
      },
      {
        name: 'Cost and risks',
        minutes: 5,
        prompts: [
          'What does the platform cost per month at normal traffic and per 1,000 orders, and what is the largest line?',
          'Name the top three risks in your Well-Architected risk register and what you would fix first.',
          'What changes first if traffic grows ten times?',
          'Listen for: numbers from the cost report, not from memory; the cost per 1,000 orders with its biggest contributor (often Step Functions state transitions or logs); risks with owners and dates; and a prioritised next step such as raising the quotas the Diwali sale would hit, rather than a rewrite.'
        ]
      }
    ],
    rubric: [
      { criterion: 'Correctness', levels: [
        '1: Describes the platform inaccurately: names or settings that are not what was built, such as "the tasks have public IPs", or cannot say how a request flows.',
        '2: The main flow is right, but details of what was built (which subnets, which keys, which alarms) are hazy or contradict the CDK code.',
        '3: Accurate about what was built and why, matching the code, the ADRs and the test results; numbers come from real measurements.',
        '4: Accurate and backed by evidence: points to the test, drill or report behind each claim (the Reachability Analyzer result, the oversell test, the measured RTO) and says where the evidence is thin.'
      ] },
      { criterion: 'Depth (the "why")', levels: [
        '1: Reads the diagram aloud.',
        '2: Explains the main components but not the mechanisms that make them safe, such as idempotency, conditional writes or origin access control.',
        '3: Explains the mechanism behind each guarantee: how oversell is prevented, how duplicates are absorbed, how the OIDC trust is scoped.',
        '4: Explains guarantees and their limits: under which failure each mechanism stops holding, and what catches the problem then.'
      ] },
      { criterion: 'Trade-offs', levels: [
        '1: Every choice is "best practice".',
        '2: Names alternatives for one or two choices.',
        '3: Defends the main choices against the obvious alternatives (Lambda or Fargate, DynamoDB or RDS, pilot light or warm standby) with requirements and numbers.',
        '4: Knows which decisions are hard to reverse, which would change at ten times the traffic, and what they would revisit first.'
      ] },
      { criterion: 'Security and cost awareness', levels: [
        '1: Cannot say how secrets, keys and access are managed, or what the platform costs.',
        '2: Knows the controls exist but not how they are scoped; cost is a single guess.',
        '3: Explains least privilege per role, the encryption keys, the proof of no internet path and the GuardDuty findings reviewed; gives the monthly cost and the cost per 1,000 orders from the cost report.',
        '4: Connects risk and money: the top risks from the register with owners, the cheapest mitigation for each, and the guardrails (budgets, alarms, deny policies) that keep both in check.'
      ] },
      { criterion: 'Communication', levels: [
        '1: No structure; the reviewer cannot follow.',
        '2: Follows the diagram but spends too long on detail and runs out of time before DR and cost.',
        '3: Keeps to the time boxes, answers the question asked and admits gaps plainly.',
        '4: Presents like the owner of the design: headline first, crisp answers, open actions noted, and a close with the three changes they would make next.'
      ] }
    ]
  }
]);
