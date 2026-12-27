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

// ------------------------------------------------------------------ part 2: scenario and troubleshooting drills (10 to 15 minutes each)
COURSE.addDrills([
  {
    id: 'drill-01',
    title: 'A private instance cannot reach the internet',
    minutes: 12,
    scenario: `\`kl-stock-sync\` is an EC2 instance in \`kl-private-1a\` (10.20.10.0/24) of \`kl-vpc\`. Every five minutes it calls a distributor's stock API at \`https://stock.ds-hyd-0007.example\`. The VPC was built without a NAT gateway ({{lesson:m03-l4}}), so yesterday a teammate created one in the console and added a default route to \`kl-rtb-private\`. Since then every call fails after 10 seconds with a connection timeout. Reads from S3 through the gateway endpoint still work, and Session Manager still opens a shell.

You have the console, the CLI and a Session Manager shell on the instance. Talk through your checks in order, find the cause, fix it, and say how you would stop it happening again.`,
    hints: [
      'From the instance: `getent hosts stock.ds-hyd-0007.example` returns a public address, and `curl -sS -o /dev/null --max-time 10 https://stock.ds-hyd-0007.example/v1/health` fails with curl error 28 (timed out). DNS works; nothing answers.',
      'The route table of `kl-private-1a` is `kl-rtb-private`: `local` for 10.20.0.0/16, the S3 prefix-list route to the gateway endpoint, and `0.0.0.0/0` to `nat-0c1d2e3f4a5b6c7d8`, state `active`.',
      '`describe-nat-gateways` for that gateway: state `available`, connectivity type `public`, an Elastic IP, and a `SubnetId` whose CIDR block is 10.20.10.0/24.',
      'The gateway\'s metrics for the last hour: `BytesInFromSource` rises every five minutes; `BytesInFromDestination` stays at zero.',
      'The network ACL of `kl-private-1a` allows outbound TCP 443 and inbound TCP 1024-65535; the instance\'s security group allows all outbound traffic.'
    ],
    checklist: [
      'Classifies the symptom: a timeout on internet destinations only, while DNS and S3 work, so packets are lost on the internet path rather than refused',
      'Follows the path hop by hop: the instance\'s route table, the NAT gateway, the route table of the NAT gateway\'s own subnet, the internet gateway',
      'Checks which subnet the NAT gateway is in and spots that it is a private one',
      'Rules out the security group (stateful, outbound open) and the network ACL with evidence instead of skipping them',
      'Fixes it with a new NAT gateway in `kl-public-1a`, because a NAT gateway cannot be moved, then replaces the route and deletes the old gateway',
      'Proves the fix: the API call answers and Reachability Analyzer finds a path',
      'Mentions the cost of the leftover gateway and its Elastic IP, and that one NAT gateway makes both AZs depend on ap-south-1a',
      'Prevention: NAT gateways created by code, a saved Reachability Analyzer check after network changes, or a regional NAT gateway that needs no public subnet'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Classify the failure from the instance.** In the Session Manager shell, \`getent hosts stock.ds-hyd-0007.example\` resolves, so DNS through the VPC resolver works. \`curl -sS -o /dev/null --max-time 10 https://stock.ds-hyd-0007.example/v1/health\` fails with error 28: no answer at all. A refused connection or a TLS error would mean something replied; a timeout means packets are lost. S3 still works because its traffic follows the prefix-list route to the gateway endpoint and never touches the NAT gateway.
2. **Read the route table of the instance's subnet.** \`aws ec2 describe-route-tables --filters Name=association.subnet-id,Values=$SUBNET_1A --query 'RouteTables[0].Routes[].[DestinationCidrBlock,DestinationPrefixListId,GatewayId,NatGatewayId,State]' --output table\` shows \`0.0.0.0/0\` to the new NAT gateway, \`active\`. The first hop is right.
3. **Look at the NAT gateway itself.** \`aws ec2 describe-nat-gateways --nat-gateway-ids $NAT_ID --query 'NatGateways[0].[State,ConnectivityType,SubnetId,NatGatewayAddresses[0].PublicIp]' --output text\` shows \`available\`, \`public\` and an Elastic IP, all as expected. But \`aws ec2 describe-subnets --subnet-ids $NAT_SUBNET --query 'Subnets[0].CidrBlock' --output text\` returns 10.20.10.0/24: the gateway sits in \`kl-private-1a\`.
4. **Follow the next hop.** A zonal NAT gateway sends translated traffic out through the route table of its own subnet, which must send 0.0.0.0/0 to the internet gateway: the second of the two routes in {{lesson:m03-l4}}. This gateway's subnet uses \`kl-rtb-private\`, whose default route points back at the NAT gateway. Nothing leads to \`kl-igw\`.
5. **Confirm with numbers.** \`aws cloudwatch get-metric-statistics --namespace AWS/NATGateway --metric-name BytesInFromDestination --dimensions Name=NatGatewayId,Value=$NAT_ID --start-time $START --end-time $END --period 300 --statistics Sum\` returns zeros while \`BytesInFromSource\` grows: requests reach the gateway and no reply ever comes back. Reachability Analyzer agrees: \`aws ec2 create-network-insights-path --source $INSTANCE_ID --destination $IGW_ID --protocol tcp --destination-port 443\`, then \`aws ec2 start-network-insights-analysis --network-insights-path-id $PATH_ID\`. The analysis finds no path and names the route table as the blocking component. Each analysis costs {{price:vpc.reachability.analysis}}.
6. **Rule out the other layers.** The security group is stateful and allows all outbound traffic. \`aws ec2 describe-network-acls --filters Name=association.subnet-id,Values=$SUBNET_1A\` shows outbound 443 and inbound 1024-65535 allowed. A blocking rule would show as REJECT in the flow logs; here the packets leave the instance and are lost after the gateway.

#### Cause

The {{term:NAT gateway}} was created in the private subnet \`kl-private-1a\` instead of the public subnet \`kl-public-1a\`; in the console's subnet list the two names differ by one word. A NAT gateway in a subnet with no route to the internet gateway translates the packets and then has nowhere to send them.

#### Fix

1. A NAT gateway cannot move to another subnet, so create a new one where it belongs: \`aws ec2 create-nat-gateway --subnet-id $PUBLIC_1A --allocation-id $EIP_ALLOC --tag-specifications 'ResourceType=natgateway,Tags=[{Key=Name,Value=kl-nat-a},{Key=project,Value=kiranaloop}]'\`, then \`aws ec2 wait nat-gateway-available --nat-gateway-ids $NEW_NAT\`.
2. Point the route at it: \`aws ec2 replace-route --route-table-id $RTB_PRIVATE --destination-cidr-block 0.0.0.0/0 --nat-gateway-id $NEW_NAT\`.
3. Prove it: the \`curl\` call returns 200, and the saved Reachability Analyzer path now runs through the new gateway and \`kl-igw\`.
4. Delete the wrong gateway (\`aws ec2 delete-nat-gateway --nat-gateway-id $NAT_ID\`) and release its Elastic IP once the deletion finishes (\`aws ec2 release-address --allocation-id $OLD_EIP_ALLOC\`). A NAT gateway costs {{price:vpc.nat.zonal.hour}} for every hour it exists, and an Elastic IP attached to nothing costs {{price:vpc.ipv4.hour}}.

\`kl-private-1b\` shares \`kl-rtb-private\`, so its traffic now crosses to ap-south-1a. That adds {{price:data.interaz.gb}} in each direction and makes 1b depend on 1a. For production, give each AZ its own route table and NAT gateway, or use one regional NAT gateway.

#### Stop it recurring

- Create NAT gateways from code (the \`KlNetwork\` stack of {{lesson:m11-l3}}): the CDK VPC construct places them in public subnets, and \`cdk diff\` shows the change for review.
- After every network change, re-run a saved Reachability Analyzer path from the app tier to \`kl-igw\`, next to the path from the internet to port 8080 that must stay blocked ({{lesson:m03-l7}}).
- Consider a regional NAT gateway: it takes only the VPC, so there is no subnet to get wrong.
- Alarm on the job's own failures, so the next break is noticed within minutes and not by the distributor.

Revise: {{lesson:m03-l2}} (what makes a subnet public), {{lesson:m03-l4}}, {{lesson:m03-l7}}.`
  },
  {
    id: 'drill-02',
    title: 'Lambda times out connecting to RDS',
    minutes: 12,
    scenario: `\`kl-sales-report\` is a new Java 25 function that EventBridge Scheduler runs at 06:00 IST. It reads yesterday's sales per city from \`kl-reporting\` (RDS for PostgreSQL) through \`kl-reporting-proxy\`, signing in as \`kl_app\` with an IAM authentication token, and writes a CSV to S3. Against a local PostgreSQL it finishes in about 2 seconds. In ap-south-1 every run ends with \`Task timed out after 10.00 seconds\`.

The function is attached to \`kl-private-1a\` and \`kl-private-1b\` with a new security group, \`kl-sales-report-sg\`. The proxy runs in the isolated subnets with \`kl-db-sg\`, the group the other services already use. You can read the function's configuration and logs, the VPC and its flow logs. Find the cause, fix it, and say what keeps the next function from failing the same way.`,
    hints: [
      'One run\'s log: `Connecting to kl-reporting-proxy.proxy-…:5432 as kl_app`, then nothing until `Task timed out after 10.00 seconds`. No stack trace, no SQL error.',
      '`get-function-configuration`: timeout 10 seconds, the two private subnets, security group `kl-sales-report-sg`. The proxy endpoint resolves to addresses in 10.20.20.0/24 and 10.20.21.0/24.',
      '`kl-db-sg` inbound: TCP 5432 from `kl-app-sg` only. `kl-sales-report-sg` has no inbound rules and allows all outbound traffic.',
      'The JDBC URL sets no `connectTimeout`; the PostgreSQL JDBC driver waits 10 seconds for a connection by default.',
      'The VPC flow log `/kl/vpc/kl-vpc/flow-logs` has REJECT records from the function\'s addresses to port 5432 on the proxy\'s addresses.'
    ],
    checklist: [
      'Reads a silent timeout after "Connecting" as a TCP connection that never completes, not a slow query or bad credentials',
      'Checks the function\'s VPC attachment and the security group it really uses',
      'Compares the inbound rules of `kl-db-sg` with the function\'s security group, by group reference',
      'Explains why the log shows a Lambda timeout instead of a driver error: the driver\'s 10-second connect timeout equals the function timeout',
      'Fix: allow TCP 5432 on `kl-db-sg` from `kl-sales-report-sg`, and set client timeouts well below the function timeout',
      'Follows the function\'s next network call: S3 through the gateway endpoint works, while any other AWS API would need an interface endpoint or NAT',
      'Knows the other shapes: an authentication error or "too many clients" arrives within milliseconds, with a message',
      'Prevention: the security group rule written next to the function in code, a smoke test after each deploy, alarms on Errors for scheduled functions'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Read one run end to end.** In Logs Insights on \`/aws/lambda/kl-sales-report\`: \`fields @timestamp, @message | filter @requestId = "<request id>" | sort @timestamp asc\`. The last line before the timeout is the connect message, with no stack trace, because the platform stopped the function. Then across runs: \`filter @type = "REPORT" | stats count(*) as runs, max(@duration) as maxMs by bin(1d)\`. Every run lasts 10,000 ms, so this is not load or bad luck. An authentication failure or \`too many clients already\` would come back within milliseconds with a message; silence for the whole timeout means the TCP handshake never finished.
2. **Check where the function runs.** \`aws lambda get-function-configuration --function-name kl-sales-report --query '{timeout:Timeout,subnets:VpcConfig.SubnetIds,groups:VpcConfig.SecurityGroupIds}'\`. It is attached to the VPC (without that, a 10.20.x address would be unreachable from the start) and uses \`kl-sales-report-sg\`. Find the addresses it sends from: \`aws ec2 describe-network-interfaces --filters Name=interface-type,Values=lambda Name=group-id,Values=$FN_SG --query 'NetworkInterfaces[].[PrivateIpAddress,SubnetId]' --output table\`.
3. **Routes are not the problem.** The private and isolated subnets are both inside 10.20.0.0/16, so the \`local\` route carries the traffic in both directions ({{lesson:m03-l2}}).
4. **Security groups are the likely layer.** \`aws ec2 describe-security-group-rules --filters Name=group-id,Values=$DB_SG --query 'SecurityGroupRules[].[IsEgress,IpProtocol,FromPort,ToPort,ReferencedGroupInfo.GroupId]' --output table\` shows inbound 5432 from \`kl-app-sg\` only. The function's group is not referenced, so the proxy's network interfaces drop its SYN packets without answering.
5. **Confirm it.** On \`/kl/vpc/kl-vpc/flow-logs\`: \`filter dstPort = 5432 and action = "REJECT" | stats count(*) as rejects by srcAddr, dstAddr | sort rejects desc\` lists the function's addresses. Reachability Analyzer from one of the function's network interfaces to a proxy interface on TCP 5432 names \`kl-db-sg\` as the blocking component.
6. **Explain the shape of the error.** The PostgreSQL JDBC driver's \`connectTimeout\` defaults to 10 seconds, the same as the function's timeout, so Lambda ends the run at the moment the driver would have thrown a clear connection error.

#### Cause

The {{term:security group}} \`kl-db-sg\` admits PostgreSQL only from \`kl-app-sg\`. The new function runs with its own security group, so every connection attempt is dropped, and the driver's 10-second wait hides the reason behind a Lambda timeout.

#### Fix

1. Admit the function by group reference, not by subnet range, because Lambda's addresses change: \`aws ec2 authorize-security-group-ingress --group-id $DB_SG --protocol tcp --port 5432 --source-group $FN_SG\`.
2. Budget the time inside the function's 10 seconds ({{lesson:m08-l3}}): \`connectTimeout=3\` and \`socketTimeout=6\` on the JDBC URL, so the next network fault ends as a clear error in the log.
3. Open the connection during initialisation and reuse it across invocations; the proxy pools the real database connections behind it ({{lesson:m07-l3}}).
4. Run it once by hand, \`aws lambda invoke --function-name kl-sales-report out.json\`, and check the CSV.

Before you close the incident, follow the function's next call. It writes to S3, and \`kl-rtb-private\` has the S3 gateway endpoint, so that works. A function attached to a VPC has no internet access and no public address, so any other AWS API it calls, such as Secrets Manager or SNS, needs an interface endpoint or a NAT gateway, or it hangs in exactly the same way.

#### Stop it recurring

- Write the rule next to the function in the CDK app, \`proxy.getConnections().allowFrom(fn, Port.tcp(5432))\`, so the function cannot be deployed without its access ({{lesson:m11-l3}}).
- Review every client timeout against the function timeout, and the function timeout against its caller's.
- Alarm on \`Errors\` for scheduled functions, because nobody waits on their response, and invoke each new function once after its deploy as a smoke test.

Revise: {{lesson:m08-l1}}, {{lesson:m08-l3}}, {{lesson:m07-l3}}, {{lesson:m03-l3}}, {{lesson:m03-l7}}.`
  },
  {
    id: 'drill-03',
    title: 'A presigned URL returns 403',
    minutes: 12,
    scenario: `Store owners upload delivery invoices from the KiranaLoop app. The app calls \`POST /invoices/upload-url\`; the function \`kl-invoice-upload-url\` signs a presigned PUT URL for \`kl-invoices-<suffix>\` with its execution role, \`kl-invoice-signer\`, valid for 10 minutes, and the app sends the PDF straight to S3.

Since about 09:15 today every upload fails with HTTP 403, within seconds of the URL being issued. Downloads of older invoices through presigned GET URLs still work. Nothing was deployed to the function or the app. Find the cause and fix it without weakening anything.`,
    hints: [
      'The body of a failed upload: `<Code>AccessDenied</Code>`, and the message names the role session `kl-invoice-signer/…`, the action `kms:GenerateDataKey` and a key ARN.',
      'The URL\'s query string: an `X-Amz-Credential` that starts with `ASIA` (temporary credentials), `X-Amz-Expires=600`, `X-Amz-SignedHeaders=host` and an `X-Amz-Security-Token`.',
      'CloudTrail event history: `PutBucketEncryption` on `kl-invoices-<suffix>` at 09:12 by a `kl-developer` session. The bucket\'s default encryption is now SSE-KMS with the key behind `alias/kl-app`; before, it was SSE-S3.',
      'The policy simulator for `kl-invoice-signer`: `s3:PutObject` on the bucket is allowed, `kms:GenerateDataKey` on the key is `implicitDeny`.',
      'The key policy of `alias/kl-app` has the statement that lets IAM policies in the account grant use of the key.'
    ],
    checklist: [
      'Reads the error body before anything else and separates the three families of presigned 403: `SignatureDoesNotMatch`, `Request has expired`, and `AccessDenied` from a policy',
      'Knows a presigned URL carries the signer\'s permissions, checked when S3 receives the upload and not when the URL is made',
      'Finds what changed in CloudTrail instead of guessing',
      'Knows that an upload to an SSE-KMS bucket needs `kms:GenerateDataKey` on the key for the requester, and a download needs `kms:Decrypt`',
      'Fixes the signer\'s identity policy with the key ARN and a `kms:ViaService` condition, rather than reverting the encryption or opening the key policy',
      'Retests with a fresh URL, then checks that the new objects can be downloaded',
      'Prevention: grants that follow the bucket\'s key in code, a canary that uploads through a fresh URL, an alarm when it fails'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Read the error body, not only the status.** \`curl -s -o err.xml -w '%{http_code}' --upload-file INV-ORD-2026-000187.pdf "$URL"; cat err.xml\`. The \`Code\` element sorts every presigned 403 into one of three families:
  - \`SignatureDoesNotMatch\`: the request differs from what was signed, such as the method, the key, a signed header like \`Content-Type\`, or the Region in the credential scope.
  - \`AccessDenied\` with \`Request has expired\`: \`X-Amz-Date\` plus \`X-Amz-Expires\` has passed, or the temporary credentials that signed the URL expired first.
  - \`AccessDenied\` naming an action: a policy said no. Here it names \`kms:GenerateDataKey\`, so S3 could not get a data key on the signer's behalf.
2. **Find whose permissions the URL carries.** \`echo "$URL" | tr '&?' '\\n\\n' | grep '^X-Amz-'\` lists the signing parameters. An access key ID starting with \`ASIA\` means role credentials; here they belong to the function's execution role, \`kl-invoice-signer\`, which the error message also names. A presigned URL is a request signed in advance: S3 evaluates the signer's permissions when the upload arrives, so a change made after signing applies to URLs already issued ({{lesson:m06-l5}}).
3. **Find what changed.** \`aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=PutBucketEncryption --max-items 5 --query 'Events[].[EventTime,Username]' --output table\` shows a change at 09:12, and \`aws s3api get-bucket-encryption --bucket kl-invoices-<suffix>\` now returns \`aws:kms\` with the key's ARN. The older invoices are SSE-S3 objects, which need no KMS permission to read: that is why downloads still work.
4. **Test the signer's permissions.** \`aws iam simulate-principal-policy --policy-source-arn arn:aws:iam::<account>:role/kl-invoice-signer --action-names kms:GenerateDataKey --resource-arns $KEY_ARN --query 'EvaluationResults[0].EvalDecision'\` returns \`implicitDeny\`; the same call for \`s3:PutObject\` on an object ARN under \`incoming/\` returns \`allowed\`. The key policy (\`aws kms get-key-policy --key-id $KEY_ARN --policy-name default\`) has the statement that lets the account's IAM policies grant use of the key, so the gap is in the identity policy, not in the key policy ({{lesson:m02-l6}}).

#### Cause

At 09:12 the bucket's default encryption changed from SSE-S3 to {{term:SSE-KMS}} with the customer managed key behind \`alias/kl-app\`. For every upload, S3 now asks KMS for a data key on behalf of the requester, which for a presigned URL is the signer. \`kl-invoice-signer\` may write objects but may not use the key, so every upload is refused.

#### Fix

1. Ask why the encryption changed before you touch it. It is probably a compliance requirement, so going back to SSE-S3 is not the fix.
2. Add one statement to the signer's identity policy: allow \`kms:GenerateDataKey\` on the key's full ARN, with the condition \`kms:ViaService\` = \`s3.ap-south-1.amazonaws.com\`, so the role can use the key only through S3.
3. Give the role that signs download URLs \`kms:Decrypt\` on the same key, or the first new invoice will fail to open.
4. Request a fresh URL and upload again (HTTP 200), then download the new object through a presigned GET.

Never widen the key policy to all principals to make the error go away.

#### Stop it recurring

- Keep the grant and the encryption together in code: in the CDK app, \`invoices.grantPut(signerRole)\` adds the KMS permissions for the bucket's key automatically, so a change of key and its grants arrive in one reviewed \`cdk diff\` ({{lesson:m11-l3}}).
- Run a canary every few minutes that asks for an upload URL and uploads a test PDF, with an alarm when it fails ({{lesson:m12-l4}}).
- Change bucket settings only through the pipeline: a console change that no code knows about is what broke production here.

Revise: {{lesson:m06-l5}}, {{lesson:m02-l5}}, {{lesson:m02-l6}}.`
  },
  {
    id: 'drill-04',
    title: 'The ALB returns 502, then 504',
    minutes: 15,
    scenario: `The catalogue service \`kl-catalogue\` (version 1.8.0, on the JDK's built-in HTTP server) runs on ECS Fargate behind \`kl-alb\`. On the first day of the Diwali sale two things show up on the dashboard. From early morning there is a trickle of \`502 Bad Gateway\`, a few an hour, mostly when traffic is light. From 18:30, at the evening peak, \`504 Gateway Timeout\` jumps to hundreds a minute and product pages spin for a minute before failing.

Version 1.8.0 added \`GET /api/products/{id}/availability\`, which asks the distributor's stock API, through the NAT gateways, whether a product is in stock. The load balancer writes access logs to S3. Separate the two problems, find the cause of each and fix both.`,
    hints: [
      '`AWS/ApplicationELB` for `kl-alb`: `HTTPCode_ELB_502_Count` about 3 an hour all day; `HTTPCode_ELB_504_Count` from 0 to about 400 a minute at 18:30; `HTTPCode_Target_5XX_Count` 0 all day; `HealthyHostCount` steady at 4.',
      'Access log lines with 502: `request_processing_time`, `target_processing_time` and `response_processing_time` all `-1`, `target_status_code` `-`, spread over every path.',
      'Access log lines with 504: `request_processing_time` about 0.001, `target_processing_time` `-1`, and a `request_creation_time` 60 seconds before `time`; all on `/api/products/…/availability`.',
      'The load balancer\'s `idle_timeout.timeout_seconds` is 60. The task definition does not set `sun.net.httpserver.idleInterval`, so the JDK server closes idle keep-alive connections after 30 seconds.',
      'The availability handler calls the distributor with `java.net.http.HttpClient` and no timeout. The distributor reports slow responses since 18:20. The tasks\' CPU is low.'
    ],
    checklist: [
      'Separates errors generated by the load balancer from errors sent by the service, using the ELB and Target metrics, before anything else',
      'Classifies the access log lines by their timing fields: never dispatched (502) versus dispatched with no answer before the idle timeout (504)',
      'Explains the keep-alive race: the target closes idle connections after 30 seconds while the load balancer reuses them for up to 60',
      'Fixes the 502s on the target side: a keep-alive timeout longer than the load balancer\'s idle timeout',
      'Explains the 504s: a slow dependency with no client timeout holds requests past the idle timeout',
      'Fixes the 504s with a short client timeout, a fallback answer and caching, not by raising the idle timeout',
      'Notices that low CPU means more tasks would not help, and caps the calls to the distributor',
      'Prevention: separate alarms for ELB 502, ELB 504 and target 5xx, and a timeout on every outbound call'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Who produced the errors?** In \`AWS/ApplicationELB\`, compare \`HTTPCode_ELB_502_Count\` and \`HTTPCode_ELB_504_Count\` (generated by the load balancer) with \`HTTPCode_Target_5XX_Count\` (sent by the service): \`aws cloudwatch get-metric-statistics --namespace AWS/ApplicationELB --metric-name HTTPCode_ELB_504_Count --dimensions Name=LoadBalancer,Value=app/kl-alb/<id> --start-time $START --end-time $END --period 60 --statistics Sum\`, and the same for the other two. The target's count is zero, so the service never answered these requests with an error of its own: the load balancer gave up on them.
2. **Classify the log lines.** Copy the logs for 13:00 UTC (18:30 IST): \`aws s3 cp s3://<log-bucket>/AWSLogs/<account>/elasticloadbalancing/ap-south-1/<yyyy>/<mm>/<dd>/ alb/ --recursive --exclude '*' --include '*T1300Z*'\`. Count them by status code, by whether the request reached a target (field 6 is \`-1\` when it was never dispatched) and by path (field 14 holds the URL, because the quoted request line splits into three fields):

   \`\`\`bash
   zcat alb/*.log.gz | awk '$9==502 || $9==504 {split($14,u,"?"); sub(/PR-[A-Z0-9-]+/,"{id}",u[1]); print $9, ($6=="-1" ? "not-sent" : "sent"), u[1]}' | sort | uniq -c | sort -rn | head
   \`\`\`

   Two groups appear: 502 \`not-sent\` on every path, and 504 \`sent\` on the availability path only. They are two problems.
3. **Explain the 502s.** All three processing times are \`-1\`: the load balancer picked a kept-alive connection to a task, and the task closed it as the request arrived. The JDK's built-in server closes idle keep-alive connections after 30 seconds (\`sun.net.httpserver.idleInterval\`), while \`kl-alb\` reuses connections for up to 60: \`aws elbv2 describe-load-balancer-attributes --load-balancer-arn $ALB_ARN --query "Attributes[?Key=='idle_timeout.timeout_seconds'].Value"\`. A request that lands on a connection in the moment the task closes it gets a 502. Quiet hours make it worse, because more connections sit idle past 30 seconds.
4. **Explain the 504s.** These requests were dispatched (\`request_processing_time\` near zero), but no response headers arrived before the 60-second idle timeout (\`target_processing_time\` \`-1\`, and \`request_creation_time\` 60 seconds before \`time\`). The service's logs show availability calls that never finish: the distributor is slow at its own peak, and the client has no timeout, so every request waits until the load balancer gives up. Task CPU is low because the tasks are waiting, not working, so scaling out would add waiting tasks and more load on the distributor.

#### Cause

Two independent faults. The 502s come from a keep-alive mismatch that has existed since the service moved behind \`kl-alb\`: the target's idle timeout (30 seconds) is shorter than the load balancer's (60). The 504s come from 1.8.0: an unbounded synchronous call to a slow third party on the request path.

#### Fix

- **502:** start the JVM with \`-Dsun.net.httpserver.idleInterval=75\` (through \`JAVA_TOOL_OPTIONS\` in the task definition), so the task keeps idle connections longer than the load balancer does, as the ELB guide recommends. Lowering the load balancer's idle timeout below 30 seconds would also work, but it would cut off slower requests.
- **504:** give the availability call a 2-second timeout (\`HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(2))\` plus a connect timeout on the client), answer "availability unknown" when it expires, cache each product's answer for 60 seconds, and cap concurrent calls with a semaphore so the distributor sees a bounded rate. Raising the idle timeout would only make store owners wait longer for the same failure.
- Ship 1.8.1 and watch both metrics fall to zero in their usual windows.

#### Stop it recurring

- Alarm on \`HTTPCode_ELB_502_Count\`, \`HTTPCode_ELB_504_Count\` and \`HTTPCode_Target_5XX_Count\` separately, each with a runbook line saying what it means ({{lesson:m12-l1}}).
- Make "every outbound call has a timeout and a fallback" a review rule, and load-test new endpoints against a deliberately slow fake dependency: the timeout chains of {{lesson:m08-l3}} apply to containers as much as to Lambda.
- Move availability off the request path: refresh stock in the background from a queue and serve the cached value.

Revise: {{lesson:m04-l2}}, {{lesson:m10-l2}}, {{lesson:m08-l3}}, {{lesson:m12-l1}}.`
  },
  {
    id: 'drill-05',
    title: 'Cross-account KMS decrypt fails',
    minutes: 12,
    scenario: `KiranaLoop's analytics account A (111122223333) runs a nightly job with the role \`kl-analytics\`, which reads daily summaries from \`kl-reports-x7k2\` in the production account B (444455556666). The objects are meant to be encrypted with B's customer managed key \`alias/kl-reports\`. The key policy, the bucket policy and the role's identity policy were fixed in the Module 2 checkpoint and have worked for months.

Since Monday, about a third of the files fail with \`AccessDenied\` mentioning \`kms:Decrypt\`; the rest still download. Nobody has changed a policy. Find out why only some objects fail, fix it, and make sure it cannot happen again.`,
    hints: [
      'The error for a failing object names `kms:Decrypt` and a key ARN in account B whose key ID differs from the key behind `alias/kl-reports`.',
      'From account A, `aws s3api head-object` on a failing file succeeds: `ServerSideEncryption` is `aws:kms`, and `SSEKMSKeyId` is that other key. For a file that downloads, `SSEKMSKeyId` is the `alias/kl-reports` key.',
      'In account B, `aws kms describe-key` on that other key shows `KeyManager` `AWS`; its alias is `alias/aws/s3`.',
      'Account B\'s CloudTrail shows nothing for the failed decrypts. Account A\'s event history has `Decrypt` events with `errorCode` `AccessDenied`.',
      'A new export job in account B, deployed last Friday, uploads with `aws s3 cp … --sse aws:kms` and no `--sse-kms-key-id`.'
    ],
    checklist: [
      'Notices the pattern (only some objects fail) and compares a failing object with a working one before touching any policy',
      'Reads the key ARN in the error and in `head-object`, and identifies the AWS managed key `aws/s3`',
      'Knows that an AWS managed key\'s policy cannot be changed, so no other account can ever use it',
      'Knows that a request that asks for `aws:kms` without a key ID gets `aws/s3`, whatever the bucket\'s default says',
      'Looks for denied cross-account calls in the caller\'s account, because they are not logged in the key owner\'s account',
      'Fix: correct the export job, re-encrypt the affected objects with the customer managed key, retest from account A',
      'Prevention: a bucket policy that refuses uploads with any other key, and keys always named by full ARN'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Compare a failing object with a working one.** From account A: \`aws s3api head-object --bucket kl-reports-x7k2 --key summaries/2026-12-21/hyd.csv --query '[ServerSideEncryption,SSEKMSKeyId,LastModified]'\`, then the same for a file that downloads. \`head-object\` needs no KMS permission, so it works on both. Same bucket, same role, two different key IDs: the policies are fine and the objects differ.
2. **Identify the other key.** In account B: \`aws kms describe-key --key-id $OTHER_KEY_ARN --query 'KeyMetadata.[KeyManager,Description]'\` returns \`AWS\` and the description of the default key that protects S3 objects, and \`aws kms list-aliases --key-id $OTHER_KEY_ARN\` shows \`alias/aws/s3\`. That is B's AWS managed key for S3. Its key policy lets only principals in account B use it, through S3, and nobody can edit it, so no grant or identity policy in A can ever make these objects readable ({{lesson:m02-l6}}).
3. **Look for the denials in the right account.** Cross-account requests that KMS denies are logged only in the caller's account, so B's trail is silent. In account A: \`aws cloudtrail lookup-events --lookup-attributes AttributeKey=EventName,AttributeValue=Decrypt --max-items 20 --query 'Events[].CloudTrailEvent' --output text | jq -r 'select(.errorCode != null) | [.eventTime, .errorCode, .errorMessage] | @tsv'\` shows the failures, one per object.
4. **Find the writer.** \`aws s3api get-bucket-encryption --bucket kl-reports-x7k2\` still names the customer managed key, which is why nobody suspected the bucket. The new export job sends \`--sse aws:kms\` without \`--sse-kms-key-id\`. When a request asks for SSE-KMS and names no key, S3 uses the uploading account's AWS managed key, \`aws/s3\`; the bucket default applies only when the request sends no encryption header at all. The \`LastModified\` dates of the failing objects start on Friday night.

#### Cause

The new export job asks for SSE-KMS without naming a key, so its files are encrypted with account B's {{term:AWS managed key}} \`aws/s3\`, which no other account can use. Files written by the old path still use \`alias/kl-reports\` and download fine.

#### Fix

1. Fix the job: either drop \`--sse aws:kms\` so the bucket default applies, or name the key by full ARN, \`--sse aws:kms --sse-kms-key-id arn:aws:kms:ap-south-1:444455556666:key/<kl-reports key id>\`. An alias in this parameter is resolved in the caller's account, which is why AWS recommends the full ARN.
2. Re-encrypt the affected objects in account B by copying them onto themselves with the right key, one date prefix at a time from Friday onwards: \`aws s3 cp s3://kl-reports-x7k2/summaries/2026-12-18/ s3://kl-reports-x7k2/summaries/2026-12-18/ --recursive --sse aws:kms --sse-kms-key-id $KL_REPORTS_KEY_ARN\`. The change of encryption is what makes a copy onto itself legal. Run it with a role in B that may read the objects (any principal in B with S3 access can use \`aws/s3\` through S3) and may use the customer managed key.
3. Retest from account A (\`aws s3 cp s3://kl-reports-x7k2/summaries/2026-12-21/hyd.csv -\`), then re-run the nightly job for the missed days.

#### Stop it recurring

- Add a bucket policy statement in B that denies \`s3:PutObject\` unless \`s3:x-amz-server-side-encryption-aws-kms-key-id\` equals the customer managed key's ARN. Every writer must then name the right key, and a job like this one fails on its first upload instead of silently writing unreadable files.
- Name KMS keys by full ARN in every job and template, and never ask for \`aws:kms\` without a key ID.
- Make the reader fail loudly: the nightly job checks \`SSEKMSKeyId\` with \`head-object\` before it starts and reports the first unexpected key it finds.

Revise: {{lesson:m02-l6}}, {{lesson:m02-l3}}, {{lesson:m02-l5}}, {{lesson:m06-l5}}.`
  },
  {
    id: 'drill-06',
    title: 'The NAT gateway bill spikes',
    minutes: 12,
    scenario: `In November KiranaLoop added two zonal NAT gateways, \`kl-nat-a\` in \`kl-public-1a\` and \`kl-nat-b\` in \`kl-public-1b\`, so the catalogue tasks can call the distributors' stock APIs. In the same change the shared \`kl-rtb-private\` was split into one route table per AZ, \`kl-rtb-private-1a\` and \`kl-rtb-private-1b\`, each pointing at its own AZ's gateway.

The daily Cost Anomaly Detection alert from Module 1 now reports EC2 spend in ap-south-1 at about 30 times its usual daily level since 2 December. The distributors' APIs return small JSON answers. Find what is sending the bytes, stop the cost, and make sure the next change cannot do this silently.`,
    hints: [
      'Cost Explorer, daily, grouped by usage type: `APS3-NatGateway-Bytes` went from about 3 GB a day to about 900 GB a day on 2 December; `APS3-NatGateway-Hours` is flat.',
      'CloudWatch, `AWS/NATGateway`: `BytesInFromDestination` on `kl-nat-b` sums to about 880 GB a day; `kl-nat-a` stays near 2 GB. Far more comes in from the internet side than goes out.',
      'Flow logs in `/kl/vpc/kl-vpc/flow-logs`: the largest inbound flows go to the image workers in 10.20.11.0/24, from addresses inside the prefixes that AWS\'s `ip-ranges.json` lists for service `S3` in `ap-south-1`.',
      '`describe-vpc-endpoints` for the S3 gateway endpoint: `RouteTableIds` lists only `kl-rtb-private-1a`. The same is true of the DynamoDB gateway endpoint.',
      'CloudTrail: `CreateRouteTable` and `ReplaceRouteTableAssociation` for `kl-private-1b` on 2 December.'
    ],
    checklist: [
      'Starts from the bill line (the usage type), narrows to one gateway with its metrics, then to the talkers with flow logs',
      'Separates the hourly charge from the per-GB processing charge, and knows processing is charged on bytes in both directions',
      'Reads flow logs on the instances\' side, because the NAT gateway\'s own interface records its private address as the destination',
      'Identifies AWS service traffic (S3) going through NAT because a route table lacks the gateway endpoint',
      'Fix: associate the S3 and DynamoDB gateway endpoints with the new route table, then confirm the bytes leave the gateway',
      'Puts numbers on it: the cost per day so far and the cost after the fix',
      'Prevention: endpoints defined together with route tables in code, an alarm on NAT bytes, a tighter anomaly threshold, a review step for route table changes'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Find the bill line.** In Cost Explorer (console, or \`aws ce get-cost-and-usage --time-period Start=2026-11-25,End=2026-12-09 --granularity DAILY --metrics UnblendedCost UsageQuantity --group-by Type=DIMENSION,Key=USAGE_TYPE --filter '{"Dimensions":{"Key":"USAGE_TYPE","Values":["APS3-NatGateway-Bytes","APS3-NatGateway-Hours"]}}'\`, at {{price:ce.api.request}} per API request), the hours line is flat and the bytes line jumped on 2 December. Same gateways, far more data: a routing or workload change, not a new resource.
2. **Find the gateway and the direction.** \`aws cloudwatch get-metric-statistics --namespace AWS/NATGateway --metric-name BytesInFromDestination --dimensions Name=NatGatewayId,Value=$NAT_B --start-time 2026-11-28T00:00:00Z --end-time 2026-12-09T00:00:00Z --period 86400 --statistics Sum\`, then \`BytesOutToDestination\`, then both for \`kl-nat-a\`. Downloads through \`kl-nat-b\` dominate: something in \`kl-private-1b\` is pulling data in. Processing is charged on every GB in either direction, so downloads cost as much as uploads.
3. **Find who talks to whom.** Query the instances' side of the flow log, because on the gateway's own interface the destination of each outbound packet is the gateway's private address (only the custom field \`pkt-dstaddr\` shows the real one). In Logs Insights on \`/kl/vpc/kl-vpc/flow-logs\`: \`filter isIpv4InSubnet(dstAddr, "10.20.11.0/24") and isPublicIP(srcAddr) | stats sum(bytes) as bytes by dstAddr, srcAddr | sort bytes desc | limit 10\`. The top rows are the image workers receiving tens of GB each from a handful of public addresses. \`curl -s https://ip-ranges.amazonaws.com/ip-ranges.json | jq -r '.prefixes[] | select(.service == "S3" and .region == "ap-south-1") | .ip_prefix'\` shows they are S3 in Mumbai.
4. **Find why S3 goes through NAT.** \`aws ec2 describe-vpc-endpoints --filters Name=service-name,Values=com.amazonaws.ap-south-1.s3 --query 'VpcEndpoints[0].RouteTableIds'\` lists only \`kl-rtb-private-1a\`. \`aws ec2 describe-route-tables --route-table-ids $RTB_1B --query 'RouteTables[0].Routes[].[DestinationCidrBlock,DestinationPrefixListId,NatGatewayId]' --output table\` shows \`local\` and \`0.0.0.0/0\` to \`kl-nat-b\`, with no \`pl-…\` prefix-list route. With no more specific route, S3's addresses match 0.0.0.0/0, and every image download from \`kl-private-1b\` is processed by the NAT gateway. CloudTrail dates the change: the route table split on 2 December.

#### Cause

When the private route table was split per AZ, the new \`kl-rtb-private-1b\` got its NAT route but not the {{term:gateway endpoint}} associations. Every S3 and DynamoDB byte from \`kl-private-1b\` now goes through \`kl-nat-b\` and is charged as processed data.

About 880 GB a day at {{price:vpc.nat.zonal.gb}} is {{cost:vpc.nat.zonal.gb * 880}} a day, or about {{cost:vpc.nat.zonal.gb * 880 * 30}} for a 30-day month, for traffic that a gateway endpoint carries free ({{price:vpc.endpoint.gateway}}).

#### Fix

1. Associate both gateway endpoints with the new table: \`aws ec2 modify-vpc-endpoint --vpc-endpoint-id $S3_VPCE --add-route-table-ids $RTB_1B\`, and the same for the DynamoDB endpoint.
2. Check the route: \`kl-rtb-private-1b\` now has the S3 and DynamoDB prefix-list routes, which win over 0.0.0.0/0 by longest-prefix match.
3. Confirm the effect: within the hour, \`BytesInFromDestination\` on \`kl-nat-b\` falls back to the distributor API's few GB, and the next day's \`APS3-NatGateway-Bytes\` line returns to normal.

#### Stop it recurring

- Define route tables and endpoint associations together in the \`KlNetwork\` stack. In the CDK, \`vpc.addGatewayEndpoint(…)\` adds its route to the route tables of every subnet unless you narrow it, so a new route table gets the endpoint automatically ({{lesson:m11-l3}}).
- Alarm on each NAT gateway's hourly bytes (\`BytesInFromDestination\` plus \`BytesOutToDestination\`) at a few times the normal level, so a routing mistake shows up within hours, not on the bill.
- Lower the Cost Anomaly Detection threshold or add a budget on the NAT bytes usage type, and review every route table change for the endpoint routes.

Revise: {{lesson:m03-l4}}, {{lesson:m03-l5}}, {{lesson:m03-l7}}, {{lesson:m13-l5}}.`
  },
  {
    id: 'drill-07',
    title: 'DynamoDB throttles during a sale',
    minutes: 15,
    scenario: `At 10:00 on the first morning of the Diwali sale, marketing opens a flash deal: 5,000 bags of \`PR-ATTA-5KG\` at ₹199 for all stores in Hyderabad, first come, first served. To enforce the 5,000, \`kl-place-order\` added a third item to its \`TransactWriteItems\` call: decrement \`qty\` on one new item, \`PK=DEAL#DIWALI-ATTA-HYD, SK=STOCK\`, with the condition \`qty >= :n\`.

From 10:00:20, about 40% of deal orders fail with HTTP 503 after about three seconds. Ordinary orders are fine. \`kl-orders\` uses on-demand capacity; its busiest minute last month was about 700 write units a second, and the account's per-table quota has plenty of headroom. Explain what is happening, keep the sale running, and fix it properly.`,
    hints: [
      '`kl-place-order` logs `TransactionCanceledException` with cancellation reasons `[None, None, TransactionConflict]` for most failures and `[None, None, ThrottlingError]` for the rest. The function retries each failed transaction up to three times, then answers 503.',
      'CloudWatch for `kl-orders`, one-minute sums from 10:00: `TransactionConflict` in the thousands, `WriteKeyRangeThroughputThrottleEvents` above zero, `WriteMaxOnDemandThroughputThrottleEvents` and `WriteAccountLimitThrottleEvents` zero.',
      'About 600 deal orders a second arrive in the first minutes; every one of them updates the same deal item.',
      'Contributor Insights for `kl-orders`, switched on in throttled-keys mode at 10:05, lists one partition key: `DEAL#DIWALI-ATTA-HYD`.'
    ],
    checklist: [
      'Reads the cancellation reasons item by item and ties the failures to the deal item, not to the table as a whole',
      'Explains the two limits on one item: concurrent transactions on the same item cancel each other, and one partition accepts at most 1,000 write units a second, with transactional writes counting double',
      'Rules out the on-demand maximum and the account quota with the specific throttle metrics',
      'Knows that on-demand scaling, warm throughput and adaptive capacity cannot raise the limit of a single key',
      'Fix: spread the deal\'s stock over several items with different partition keys, keeping the no-oversell guarantee per item',
      'Handles the live sale: a fast, honest mitigation agreed with marketing before the redesign ships',
      'Prevention: a load test of every hot path at sale rates, Contributor Insights during sales, alarms on key-range throttles and transaction conflicts'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Read the cancellation reasons.** \`TransactionCanceledException\` lists one reason per item, in request order. The order item and the store's stock item say \`None\`; the third item, the deal, says \`TransactionConflict\` (another transaction was changing it at that moment) or \`ThrottlingError\` (its partition is over its limit, and the message itself points at hot keys). The failure belongs to one item, not to the table.
2. **Ask the table which limit it is.** \`aws cloudwatch get-metric-statistics --namespace AWS/DynamoDB --metric-name WriteKeyRangeThroughputThrottleEvents --dimensions Name=TableName,Value=kl-orders --start-time 2026-…T04:25:00Z --end-time … --period 60 --statistics Sum\` (10:00 IST is 04:30 UTC), then the same for \`TransactionConflict\`, \`WriteMaxOnDemandThroughputThrottleEvents\` and \`WriteAccountLimitThrottleEvents\`. Key-range throttles and conflicts are non-zero; the table maximum and the account limit are zero. It is not the table's size or a quota: one key range is overloaded. Plain writes to that key would carry the throttling reason \`TableWriteKeyRangeThroughputExceeded\`.
3. **Name the key.** \`aws dynamodb update-contributor-insights --table-name kl-orders --contributor-insights-action ENABLE --contributor-insights-mode THROTTLED_KEYS\`, then the Contributor Insights graphs for the table: one partition key, \`DEAL#DIWALI-ATTA-HYD\`.
4. **Do the arithmetic.** One item lives in one partition, and a partition accepts at most 1,000 write units a second. A transactional write costs two units per item ({{lesson:m07-l8}}), so one item takes at most about 500 transactional decrements a second, and 600 deal orders a second need about 1,200 units. Long before that limit, two transactions cannot change the same item at the same time: the later one is cancelled with \`TransactionConflict\`, and the function's retries add more contention. On-demand scaling, warm throughput and adaptive capacity add capacity to the table and its partitions, but never to one key ({{lesson:m07-l5}}).

#### Cause

The deal's stock is a single item on the write path of every deal order: a {{term:hot partition}} by design. Concurrent transactions on that one item conflict, and its partition reaches the per-partition write limit, so a large share of deal orders fail while the rest of the table is far below its capacity.

#### Fix

**Now, during the sale.** Pause the deal for the 20 minutes the fix takes, with marketing's agreement and a clear banner for store owners; ordinary orders are unaffected. Pausing is honest; letting 40% of orders fail at random is not.

**The fix itself: shard the stock.** Split the 5,000 bags into 20 items with *different partition keys*, \`PK=DEAL#DIWALI-ATTA-HYD#00\` to \`#19\`, \`SK=STOCK\`, with 250 bags each. Each order picks a random shard and decrements it inside the same transaction with \`qty >= :n\`; when a shard reports \`ConditionalCheckFailed\`, the order tries another, and the deal is sold out when all 20 are empty (one \`BatchGetItem\` of the 20 keys tells you). Each item still guarantees it never goes below zero, so the total can never exceed 5,000. Twenty shards spread the load to about 30 decrements a second per item. Putting the shards under one partition key with different sort keys would not help: they would share a partition.

Re-open the deal and watch \`TransactionConflict\` and \`WriteKeyRangeThroughputThrottleEvents\` stay near zero.

#### Stop it recurring

- Load-test every new hot path at sale rates before the sale. The project's oversell test (1,000 concurrent orders against 100 units) proves correctness on one item, not throughput.
- Alarm on \`WriteKeyRangeThroughputThrottleEvents\` and \`TransactionConflict\` for \`kl-orders\`, and keep Contributor Insights in throttled-keys mode on during sales.
- Make it a design rule: no single item on the write path of every order. Counters are sharded, or computed afterwards from the table's stream ({{lesson:m07-l7}}).

Revise: {{lesson:m07-l5}}, {{lesson:m07-l7}}, {{lesson:m07-l8}}, {{lesson:m08-l7}}.`
  },
  {
    id: 'drill-08',
    title: 'CloudFront serves stale content after a deploy',
    minutes: 10,
    scenario: `At 18:00 the storefront team deploys version 2.4 of the KiranaLoop web app with \`aws s3 sync dist/ s3://kl-storefront-<suffix>/ --delete\`. By 18:20 store owners report the old home page, and some get a blank page with script errors in the browser. The bucket holds the new files. The distribution's default behaviour uses the managed CachingOptimized cache policy, and the bucket is versioned because it replicates to Hyderabad.

Find out why, fix it for users now, and change the deploy so it cannot happen again.`,
    hints: [
      '`curl -sI https://<distribution>.cloudfront.net/index.html`: `x-cache: Hit from cloudfront`, `age: 52310`, and an `etag` that differs from the one `aws s3api head-object` reports for `index.html` in the bucket.',
      '`head-object` on `index.html` shows no `CacheControl`: the deploy sets no cache headers.',
      'The old `index.html` loads `assets/app.3f9a1c.js`, which `sync --delete` removed. CloudFront\'s request for it gets 403 from the origin.',
      'The CachingOptimized policy: minimum TTL 1 second, default TTL 86,400 seconds, maximum TTL 31,536,000 seconds.'
    ],
    checklist: [
      'Proves the edge is serving a cached copy: `x-cache`, `age`, and the `etag` compared with the bucket',
      'Explains the TTL: with no `Cache-Control`, the default TTL of 24 hours applies, and changing the object later does not shorten copies already cached',
      'Explains the blank pages: old HTML that points at deleted assets, and why S3 answers 403 rather than 404 here',
      'Fixes it now: restores the deleted assets, invalidates `/index.html` and `/`, and checks for a miss',
      'Changes the deploy: hashed asset names cached for a year and uploaded first, HTML with a short max-age uploaded last, no deletes of recent assets',
      'Knows that an invalidation clears CloudFront\'s caches but not browsers\', and that invalidating `/*` on every deploy is a habit to avoid'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Ask the edge what it served.** \`curl -sI https://<distribution>.cloudfront.net/index.html | grep -iE '^(x-cache|age|etag|cache-control)'\` returns \`Hit from cloudfront\`, an \`age\` of 52,310 seconds, an old \`etag\` and no \`cache-control\`. Compare with the origin: \`aws s3api head-object --bucket kl-storefront-<suffix> --key index.html --query '[ETag,LastModified,CacheControl]'\` shows the new ETag, 18:00, and \`null\`. The bucket is right; this edge location is serving a copy it fetched more than 14 hours ago.
2. **Find out why that copy is still valid.** \`aws cloudfront get-distribution-config --id $DIST_ID --query 'DistributionConfig.DefaultCacheBehavior.CachePolicyId' --output text\`, then \`aws cloudfront get-cache-policy --id $POLICY_ID --query 'CachePolicy.CachePolicyConfig.[MinTTL,DefaultTTL,MaxTTL]'\` returns 1, 86400 and 31536000. With no \`Cache-Control\` from the origin, CloudFront keeps each copy for the default TTL of 24 hours. That lifetime was fixed when the copy was stored: uploading a new object, or even changing the policy, does not shorten it. Only an invalidation, or the copy expiring, removes it. Each edge location fetched at a different time, which is why some users see the old page and others do not.
3. **Explain the blank pages.** \`curl -s https://<distribution>.cloudfront.net/index.html | grep -o 'assets/app\\.[a-f0-9]*\\.js'\` shows the old page asks for \`assets/app.3f9a1c.js\`, and \`curl -sI\` on that path returns 403. \`sync --delete\` removed it, and S3 answers 403 instead of 404 for a missing key when the caller may not list the bucket, as CloudFront with origin access control may not ({{lesson:m06-l4}}).

#### Cause

The deploy replaced \`index.html\` in place with no cache headers, so edge locations keep the old page for up to 24 hours, and \`--delete\` removed the assets that the old page still references.

#### Fix now

1. Put the deleted assets back from the previous versions in the versioned bucket (or re-upload them from the 2.3 build), so old pages work again.
2. Create an {{term:invalidation}} for the HTML: \`aws cloudfront create-invalidation --distribution-id $DIST_ID --paths /index.html /\`, then \`aws cloudfront wait invalidation-completed --distribution-id $DIST_ID --id $INVALIDATION_ID\`. Two paths are well inside the 1,000 free invalidation paths a month.
3. Check: \`curl -sI …/index.html\` now shows \`Miss from cloudfront\` and the new ETag. Browsers that cached the old page may need a reload; an invalidation does not reach them.

#### Change the deploy

- Assets carry a content hash in their names. Upload them **first**, with \`--cache-control "public, max-age=31536000, immutable"\`: a new build gets new names, so caching them for a year is safe.
- Upload \`index.html\` **last**, with \`--cache-control "max-age=60"\`. CloudFront then refetches it within a minute (with \`no-cache\`, CachingOptimized would still keep it for its 1-second minimum TTL).
- Never use \`--delete\` on deploy. Remove assets older than a few releases later, with a scheduled clean-up.
- Keep invalidations for mistakes, not as a deploy step: invalidating \`/*\` on every release throws away the whole cache and sends a burst of misses to the origin at the busiest moment.

Revise: {{lesson:m04-l3}}, {{lesson:m06-l3}}, {{lesson:m06-l4}}.`
  },
  {
    id: 'drill-09',
    title: 'SQS messages are processed twice',
    minutes: 12,
    scenario: `Store owners complain that they get two SMS messages for one order, "Order ORD-2026-000187 confirmed", about a minute apart. The messages come from \`kl-notify-store\`, a Lambda function that reads \`kl-notifications-q\` (a standard queue fed by the \`OrderPlaced\` rule on \`kl-orders-bus\`) in batches of 10 and calls the SMS provider's API once per message.

Last week the provider became slow, so the team raised the function's timeout from 20 to 90 seconds. Nobody touched the queue. About 8% of orders now get duplicates, and \`kl-notifications-dlq\` holds a few messages. Find the cause, fix it, and make the consumer safe against the duplicates that SQS will always deliver sometimes.`,
    hints: [
      '`aws sqs get-queue-attributes` on `kl-notifications-q`: `VisibilityTimeout` 60, and a redrive policy with `maxReceiveCount` 5 to `kl-notifications-dlq`.',
      'The function\'s logs: the same `messageId` appears in two invocations about 60 seconds apart, the second time with an `ApproximateReceiveCount` of 2. The first invocation ran for 74 seconds and succeeded.',
      '`NumberOfMessagesReceived` has been about 1.1 times `NumberOfMessagesSent` since the timeout change; it was 1.0 before.',
      'The handler loops over the batch, calls the provider for each message, and keeps no record of what it has sent. A message with an invalid phone number makes it throw for the whole batch.'
    ],
    checklist: [
      'Proves the duplicates are redeliveries (same `messageId`, rising receive count), not two published events',
      'Compares the visibility timeout with the real batch duration and the new function timeout',
      'Knows that Lambda checks the visibility timeout against the function timeout only when the event source mapping is created or updated',
      'Explains the second source of duplicates: one failing message makes the whole batch return to the queue',
      'Fix: visibility timeout at least six times the function timeout, partial batch responses, and an idempotency record keyed on the business event',
      'Treats an invalid phone number as a permanent failure that is recorded, not retried',
      'Redrives the DLQ only after the fix, and relies on the idempotency record to avoid resending',
      'Prevention: the queue\'s timeout derived from the function\'s in code with a unit test, timeouts on the provider call, alarms on the DLQ'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Redelivery or a second event?** Logs Insights on \`/aws/lambda/kl-notify-store\` (the handler logs one JSON line per message): \`fields @timestamp, @requestId, messageId, receiveCount | filter orderId = "ORD-2026-000187" | sort @timestamp asc\`. The same \`messageId\` in two invocations, with a receive count of 1 and then 2, means SQS delivered the same message twice. Different message IDs would mean the event was published twice, and you would look at the publisher instead.
2. **Compare the clocks.** \`aws sqs get-queue-attributes --queue-url $QUEUE_URL --attribute-names VisibilityTimeout RedrivePolicy\` returns 60 seconds; \`aws lambda get-function-configuration --function-name kl-notify-store --query Timeout\` returns 90. The REPORT lines show how long batches really take: \`filter @type = "REPORT" | stats pct(@duration, 99) as p99, max(@duration) as maxMs by bin(1h)\`, about 70,000 ms at the 99th percentile. A batch that runs longer than 60 seconds becomes visible again while the first invocation is still sending, and the event source mapping hands it to a second invocation, which sends the same SMS again.
3. **Why nothing warned.** Lambda compares the queue's visibility timeout with the function timeout only when the event source mapping is created or updated. Raising the function's timeout later changed nothing on the queue, and no check ran.
4. **The second source.** \`NumberOfMessagesReceived\` running at about 1.1 times \`NumberOfMessagesSent\` confirms extra receives. The handler throws when one message in a batch has an invalid number, so by default the whole batch returns to the queue, including messages already sent; those are sent again, and after five receives they land in \`kl-notifications-dlq\` with the bad one.

#### Cause

The {{term:visibility timeout}} (60 seconds) is shorter than a slow batch (up to about 75 seconds), which became possible when the function's timeout went to 90 seconds without the queue. One bad message fails the whole batch, and the consumer has no idempotency, so every redelivery reaches a store owner's phone.

#### Fix

1. **Queue first:** \`aws sqs set-queue-attributes --queue-url $QUEUE_URL --attributes VisibilityTimeout=540\`, six times the function timeout, as AWS recommends for Lambda consumers.
2. **Partial batch responses:** \`aws lambda update-event-source-mapping --uuid $MAPPING_UUID --function-response-types ReportBatchItemFailures\`, and return only the failed messages in \`batchItemFailures\`. Record an invalid phone number as a permanent failure and do not retry it.
3. **Idempotent sends:** before calling the provider, claim the notification with a conditional write, key \`NOTIFY#ORD-2026-000187#CONFIRMED\`, status \`IN_PROGRESS\` and a short expiry; mark it \`SENT\` once the provider accepts, and skip any message whose claim already says \`SENT\` ({{lesson:m08-l3}}). Build the key from the business event, never from the SQS message ID, which changes when the same event is published again, for example in a replay from the archive.
4. **Shorter batches:** a 3-second timeout on the provider call, and sends in parallel (virtual threads) or a smaller batch, so a batch stays far inside its window.
5. **Then redrive:** \`aws sqs start-message-move-task --source-arn $DLQ_ARN\` moves the parked messages back; the idempotency record stops the ones already sent from going out again.

#### Stop it recurring

- In the CDK app, set the queue's visibility timeout from the same constant as the function's timeout, and add a unit test that fails when \`VisibilityTimeout\` is less than six times \`Timeout\` ({{lesson:m11-l4}}).
- Alarm when \`kl-notifications-dlq\` is not empty, and on the received-to-sent ratio of the queue.
- Treat duplicates as normal: a standard queue is at-least-once even when every setting is right ({{lesson:m09-l5}}).

Revise: {{lesson:m09-l1}}, {{lesson:m08-l3}}, {{lesson:m09-l5}}.`
  },
  {
    id: 'drill-10',
    title: 'ECS tasks fail health checks after a deploy',
    minutes: 12,
    scenario: `Version 1.7.0 of the catalogue service adds a warm-up: before it opens port 8080, it loads all 48,000 products, stored in S3 as one object each, and the price lists into memory. The deployment of task definition revision 4 (image 1.7.0) to \`kl-catalogue\` on \`kl-cluster\` ran for 25 minutes, then the service rolled back to revision 3. Store owners noticed nothing. On a developer's laptop the new version starts in 9 seconds.

The service runs two Fargate tasks of 0.5 vCPU and 1 GB behind \`kl-alb\`, with the deployment circuit breaker and rollback on, as in the Module 10 lab. Find out why the deployment failed and what must change so 1.7.0 can ship.`,
    hints: [
      '`aws ecs describe-services`: the newest deployment shows `rolloutState` `FAILED` with a reason naming the circuit breaker; the events repeat "(service kl-catalogue) (task …) failed ELB health checks" for new tasks.',
      'A stopped revision-4 task: `stoppedReason` "Task failed ELB health checks in (target-group …kl-catalogue-tg…)"; it ran for about 70 seconds.',
      '`aws elbv2 describe-target-health` during the rollout: new targets `unhealthy` with reason `Target.FailedHealthChecks`, never `Target.ResponseCodeMismatch` or `Target.Timeout`.',
      'One revision-4 task\'s log in `/ecs/kl-catalogue`: "Loading catalogue" at 0 s, "Loaded 48,000 products" at 82 s, "Listening on 8080" at 83 s.',
      'The service\'s `healthCheckGracePeriodSeconds` is 60; the target group checks every 10 seconds with an unhealthy threshold of 2; the container health check has a `startPeriod` of 30 seconds.'
    ],
    checklist: [
      'Starts from the service events and the stopped reason, not from the code',
      'Reads the target health reason as "nothing listening yet", and knows what the other two reasons would have meant',
      'Lines up the timeline: start-up time against the grace period, the health check interval and the unhealthy threshold',
      'Explains why the laptop is faster: many cores and a local copy against half a vCPU and 48,000 reads over the network',
      'Fix: a faster start where possible, and a grace period and container `startPeriod` that cover the measured worst-case start-up',
      'Names the trade-off: a longer grace period delays the detection of a truly broken task and slows rollbacks',
      'Notes what went right: the circuit breaker and 100% minimum healthy kept users unaffected',
      'Prevention: start-up measured in CI on the production task size, and an alert on failed deployments'
    ],
    walkthrough: `#### Evidence, in the order you would collect it

1. **Read the service's story.** \`aws ecs describe-services --cluster kl-cluster --services kl-catalogue --query 'services[0].{grace:healthCheckGracePeriodSeconds,deployments:deployments[].{td:taskDefinition,rollout:rolloutState,reason:rolloutStateReason,failed:failedTasks},events:events[:6].message}'\`. The circuit breaker counted failed tasks up to its threshold (3 for a service of two tasks) and rolled back. With \`minimumHealthyPercent\` at 100, revision 3 kept serving the whole time, which is why nobody noticed.
2. **Why the tasks stopped.** \`aws ecs list-tasks --cluster kl-cluster --service-name kl-catalogue --desired-status STOPPED\`, then \`aws ecs describe-tasks --cluster kl-cluster --tasks $TASK_ARN --query 'tasks[].[taskDefinitionArn,stoppedReason,startedAt,stoppedAt]'\`: failed ELB health checks, about 70 seconds after the start. The container did not crash; ECS replaced it.
3. **What the load balancer saw.** \`aws elbv2 describe-target-health --target-group-arn $TG_ARN --query 'TargetHealthDescriptions[].[Target.Id,TargetHealth.State,TargetHealth.Reason]' --output table\`. The reason separates three causes. \`Target.ResponseCodeMismatch\` means the service answered with the wrong code, like the \`FAIL_HEALTH=true\` version in the Module 10 lab. \`Target.Timeout\` means packets were dropped or the service hung (security groups, NACLs, an overloaded task). \`Target.FailedHealthChecks\` means the check itself failed: here, nothing was listening on 8080 yet.
4. **Line up the timeline.** In Logs Insights on \`/ecs/kl-catalogue\`: \`fields @timestamp, @logStream, @message | filter @message like /Loading catalogue|Loaded|Listening/ | sort @logStream asc, @timestamp asc\`. On half a vCPU, fetching and parsing 48,000 objects takes about 82 seconds; the laptop has many cores and reads a local copy. Now add the settings: ECS ignores health checks for the 60-second grace period; the load balancer checks every 10 seconds, and two failures make a target unhealthy, so the target is already unhealthy when the grace period ends; ECS stops the task at about 70 seconds, before it ever listens at 83. The container health check (30-second \`startPeriod\`) is also ignored during the grace period and would fail the same way after it.

#### Cause

Version 1.7.0 needs about 85 seconds to start on the service's 0.5 vCPU tasks, longer than the 60-second grace period, so every new task is replaced before it can become healthy, and the {{term:deployment circuit breaker}} rolls the deployment back.

#### Fix

1. **Start faster where you can:** load one pre-built, compressed catalogue file instead of 48,000 objects, or move the tasks to 1 vCPU and 2 GB (which doubles their cost), and measure again.
2. **Then size the settings from the measurement:** worst-case start-up (about 85 seconds) plus two healthy checks (20 seconds) is about 105 seconds, so set the grace period to about 150: \`aws ecs update-service --cluster kl-cluster --service kl-catalogue --health-check-grace-period-seconds 150\`. Changing it does not start a deployment. Raise the container health check's \`startPeriod\` to about 120 seconds in a new task definition revision.
3. **Mind the trade-off:** a longer grace period means a really broken task is detected later, so a bad release takes longer to roll back. Keep it close to the measured start-up, not "600 to be safe".
4. **Ship again:** deploy revision 5 and watch \`describe-services\` until \`rolloutState\` is \`COMPLETED\`.

#### Stop it recurring

- Measure start-up in CI on the production task size: start the container with 0.5 vCPU and fail the build when \`/health\` takes longer than the grace period minus a margin.
- Send the \`SERVICE_DEPLOYMENT_FAILED\` event from EventBridge to the team's alerts: a silent, successful rollback still means a release did not ship.
- Write the start-up budget into the service's README or an ADR, because it ties the code to the deployment settings.

Revise: {{lesson:m10-l2}}, {{lesson:m10-l1}}, {{lesson:m04-l2}}, {{lesson:m12-l2}}.`
  }
]);

// ------------------------------------------------------------------ part 3: design exercises (45 minutes each, with a model architecture and a cost estimate)
COURSE.addDesigns([
  {
    id: 'design-01',
    title: 'The KiranaLoop order platform for a Diwali sale at 20 times normal traffic',
    minutes: 45,
    brief: `KiranaLoop's order platform, as built in project P2 and run in P3, copes with normal traffic: CloudFront and AWS WAF in front, \`kl-orders-api\` with Cognito sign-in, \`kl-place-order\` on Lambda, the \`kl-orders\` table, the \`kl-order-saga\` and the \`OrderPlaced\` fan-out on \`kl-orders-bus\`. Marketing has announced a three-day Diwali sale that opens at 10:00 on a Friday, with a flash deal every hour, and expects 20 times the usual traffic.

You have six weeks and the same team of four developers. Design what changes, show how you will know it holds before the sale starts, and estimate what the three days add to the bill.`,
    requirements: [
      'Orders: 40 a second sustained in the busiest hour (20 times the normal evening rush of 2 a second) and bursts of 400 a second in the first minutes after each flash deal opens; 800,000 orders a day for three days',
      'Browsing: about 30 catalogue and product requests per order, also at 20 times normal',
      'No overselling, including flash-deal stock with thousands of buyers; a retry with the same Idempotency-Key returns the same order',
      'p99 latency of POST /orders under 500 ms at the sustained peak; every request gets an answer, even if it is "order received, confirming"',
      'Losing an Availability Zone, or a slow payment, notification or distributor service, must not lose an order',
      'The cost of the three days is known before they start, in total and per 1,000 orders',
      'Everything is proven in a load test two weeks before the sale'
    ],
    model: [
      `### Start with the numbers
Write the rates down before any boxes. The normal evening rush is 2 orders a second; 20 times that is **40 a second** for the busiest hour, and the hourly flash deals add bursts of about **400 a second** for a minute or two, the stress case of {{lesson:m08-l1}}. One order costs 17 write units and 4.5 read units in \`kl-orders\` ({{lesson:m07-l8}}), about eight Step Functions state transitions, one event and four rule matches on \`kl-orders-bus\` (the saga and three queues), and about 0.12 seconds of \`kl-place-order\` ({{lesson:m08-l6}}). Multiply each by the rates, then compare with the quotas in ap-south-1. The rows where the burst passes a limit are the design.`,
      {
        type: 'table',
        caption: 'What the sale asks of each limit (default quotas in ap-south-1)',
        head: ['Component', 'At 40 orders a second', 'At 400 a second (bursts)', 'Default limit', 'Action'],
        rows: [
          [
            'API Gateway, account level',
            '80 requests a second',
            '800 requests a second',
            '10,000 a second, burst 5,000',
            'Throttle `POST /orders` at the load-tested maximum'
          ],
          [
            '`kl-place-order` concurrency',
            'about 5',
            'about 48',
            '1,000 per Region; new accounts start lower',
            'Read `aws lambda get-account-settings`; request a raise weeks ahead'
          ],
          [
            '`kl-orders` writes',
            '680 write units a second',
            '6,800 write units a second',
            'Warm throughput of a new table: 4,000 writes a second; one partition: 1,000',
            'Pre-warm to 8,000; shard flash-deal stock'
          ],
          [
            '`kl-order-saga` (Standard)',
            '40 starts, 320 transitions a second',
            '400 starts, 3,200 transitions a second',
            'StartExecution refills 150 a second, StateTransition 800 a second (buckets of 800)',
            'Request increases; start sagas from the outbox'
          ],
          [
            '`kl-orders-bus` (classic bus)',
            '160 rule invocations a second',
            '1,600 rule invocations a second',
            '1,100 invocations a second; throttled ones are delayed',
            'Request an increase; alarm on queue age'
          ],
          [
            'Catalogue',
            '1,200 requests a second',
            '12,000 requests a second',
            'CloudFront serves cached responses',
            'Cache `/api/products` for 60 seconds; scale tasks before 10:00'
          ]
        ]
      },
      `Three rows break at the bursts: the table's warm throughput, the Step Functions quotas and the EventBridge invocation quota. Everything else has headroom, which is worth saying aloud too: it tells the interviewer where you will not spend effort.

### What changes, and why
1. **Pre-warm \`kl-orders\` for the bursts.** At the sustained 680 write units a second the table needs nothing, the conclusion {{lesson:m07-l8}} reaches. The bursts change the answer: the table's {{term:warm throughput}}, the writes it can serve at once, is still its starting 4,000 a second, so 6,800 would throttle while on-demand scaling catches up. Pre-warm it to 8,000 before the load test two weeks ahead, for a one-time fee; warm throughput never shrinks, so the table stays ready.
2. **Shard flash-deal stock.** A deal's stock in one item caps it at about 500 transactional decrements a second and makes concurrent orders cancel each other. Keep each deal's stock in 20 items with different partition keys and let each order take from a random shard (drill-07). No item on the path of every order, ever: no global counters.
3. **Start the saga from the outbox, not from the request.** \`kl-place-order\` claims the {{term:idempotency key}}, writes the order as \`PENDING\` and answers 201 in milliseconds. The \`kl-orders-outbox\` pipe already publishes \`OrderPlaced\` from the table's stream; one more rule on \`kl-orders-bus\` starts \`kl-order-saga\`. When Step Functions throttles, EventBridge retries the start with backoff (by default for up to 24 hours) instead of failing the order, and a dead-letter queue on the rule's target catches anything that still fails. The saga's first step runs only if the order is still \`PENDING\`, so a duplicate start does nothing. Request StartExecution and StateTransition increases anyway, so the backlog drains in seconds.
4. **Cache the catalogue at the edge.** Agree with the business that catalogue prices and stock levels may be up to a minute old during the sale. Then a cache policy keyed on the path and the city parameter, with a 60-second TTL, turns most of the 12,000 requests a second into CloudFront hits ({{lesson:m04-l3}}). Scale \`kl-catalogue\` on a schedule to 8 tasks from 09:30, so the first minute does not wait for target tracking.
5. **Throttle on purpose.** Set a route throttle on \`POST /orders\` at the rate the load test proved, so a retry storm meets a 429 that clients retry with backoff and the same key, instead of an overload. Change the rate-based rule in \`kl-edge-acl\` to aggregate on a header that identifies the store together with the IP: many store owners on one mobile network share an address ({{lesson:m04-l5}}).
6. **Protect the slow parts.** Give \`kl-place-order\` reserved concurrency so the queue consumers can never take its share, and cap each consumer's event source mapping, so the distributor's stock API sees a steady rate while \`kl-inventory-q\` absorbs the burst ({{lesson:m09-l5}}).
7. **Prepare the levers.** A flag in Parameter Store pauses a flash deal in seconds; CloudFront serves the last good catalogue response if the origin fails; the analytics consumer can be paused for the day.`,
      {
        type: 'diagram',
        id: 'design-01-d1',
        title: 'The order platform for the Diwali sale',
        desc: 'Store owners\' apps reach CloudFront with AWS WAF (web ACL kl-edge-acl), a global service. CloudFront answers most catalogue requests from its cache for 60 seconds and sends misses to kl-catalogue on ECS Fargate behind kl-alb, which scales out on a schedule before the sale. POST /orders goes to the HTTP API kl-orders-api, which checks the store owner\'s JWT against the Cognito user pool kl-store-users and throttles the route at the tested maximum, then to the Lambda function kl-place-order (with SnapStart), which claims the Idempotency-Key and writes the order to the kl-orders table with conditional writes. The table is pre-warmed and keeps flash-deal stock in sharded items. The table\'s stream feeds the pipe kl-orders-outbox, which publishes OrderPlaced to kl-orders-bus. One rule starts kl-order-saga, which reserves stock and confirms the order in kl-orders; three more rules feed the inventory, notification and analytics queues, whose consumers run with capped concurrency. The kl-orders dashboard and its alarms watch the whole path.',
        w: 6,
        h: 4,
        groups: [
          { label: 'Global edge', from: [1, 0], to: [1, 3], kind: 'boundary' },
          { label: 'ap-south-1 (Mumbai)', from: [2, 0], to: [5, 3], kind: 'region' }
        ],
        nodes: [
          { id: 'users', label: 'Store owners', sub: '20,000 stores', icon: 'users', at: [0, 1] },
          { id: 'edge', label: 'CloudFront + AWS WAF', sub: '60 s catalogue cache', icon: 'cdn', at: [1, 1] },
          { id: 'cat', label: 'kl-catalogue', sub: 'ECS Fargate, scheduled scale-out', icon: 'container', at: [2, 0] },
          { id: 'api', label: 'kl-orders-api', sub: 'JWT, route throttle', icon: 'api', at: [2, 1] },
          { id: 'pool', label: 'kl-store-users', sub: 'Cognito user pool', icon: 'user-pool', at: [2, 2] },
          { id: 'fn', label: 'kl-place-order', sub: 'SnapStart, Idempotency-Key', icon: 'function', at: [3, 1], tone: 'accent' },
          { id: 'table', label: 'kl-orders', sub: 'pre-warmed, sharded deal stock', icon: 'table', at: [4, 1], tone: 'accent' },
          { id: 'pipe', label: 'kl-orders-outbox', sub: 'stream to pipe', icon: 'stream', at: [4, 2] },
          { id: 'bus', label: 'kl-orders-bus', sub: 'OrderPlaced', icon: 'bus', at: [5, 2] },
          { id: 'saga', label: 'kl-order-saga', sub: 'started by a rule', icon: 'workflow', at: [5, 1] },
          { id: 'queues', label: 'Three queues', sub: 'capped consumers', icon: 'queue', at: [5, 3] },
          { id: 'ops', label: 'kl-orders dashboard', sub: 'alarms and runbook', icon: 'monitor', at: [3, 3], tone: 'muted' }
        ],
        edges: [
          { from: 'users', to: 'edge', label: 'HTTPS' },
          { from: 'edge', to: 'cat', label: 'cache misses', style: 'dashed' },
          { from: 'edge', to: 'api', label: 'POST /orders' },
          { from: 'api', to: 'pool', label: 'JWKS', style: 'dashed' },
          { from: 'api', to: 'fn' },
          { from: 'fn', to: 'table', label: 'conditional writes' },
          { from: 'table', to: 'pipe', label: 'stream' },
          { from: 'pipe', to: 'bus', label: 'OrderPlaced' },
          { from: 'bus', to: 'saga', label: 'rule' },
          { from: 'bus', to: 'queues', label: 'three rules' },
          { from: 'saga', to: 'table', label: 'reserve, confirm', style: 'dashed' }
        ]
      },
      `### Failure during the sale
- **An Availability Zone fails.** Lambda, DynamoDB, SQS, EventBridge and Step Functions already run across AZs. The catalogue's scheduled minimum of 8 tasks is spread over two AZs, and 4 tasks must carry the cached load alone, so the load test checks that number too.
- **The payment gateway slows down.** The saga's payment step retries with backoff and jitter; orders wait as \`PENDING_PAYMENT\` and the app shows that honestly. Nothing is lost, because the order was durable before the saga started.
- **A consumer breaks.** Its queue fills, its DLQ catches poison messages, and an alarm on the age of the oldest message pages the on-call engineer; the other consumers and the order path carry on.

### Proving it before the sale
Two weeks before: confirm every raised quota in Service Quotas, pre-warm the table, then run a load test at the sustained rate for 30 minutes and at the burst rate for 15, against the production configuration in a separate account or at night. Watch the throttle metrics, not only latency: Lambda \`Throttles\`, DynamoDB \`WriteKeyRangeThroughputThrottleEvents\` and \`TransactionConflict\`, Step Functions \`ExecutionThrottled\`, and queue age. Then run one game day: inject the 3-second payment delay from the Module 12 lab and check that the alarm, the runbook and the levers work. Freeze deployments for the three days except fixes.`,
      {
        type: 'callout',
        kind: 'interview',
        title: 'How to spend the 45 minutes',
        md: 'Five minutes of numbers, five on the table of limits, fifteen on the four changes that matter (pre-warming, sharded stock, the outbox-started saga, edge caching), ten on failure and the load test, five on cost. Name the quotas with their values; "AWS scales automatically" is the answer the interviewer is waiting to challenge.'
      }
    ],
    cost: [
      '**Assumptions.** Three sale days at 800,000 orders a day: 2.4 million orders. Order-path quantities per 1,000 orders from {{lesson:m13-l5}} (2,000 API requests, 7,000 Lambda invocations of 512 MB for 120 ms on Arm, 17,000 write and 4,500 read units, 8,000 state transitions, 1,000 events, 9,000 queue requests, about 10 MB of logs), plus 1,000 EventBridge Pipes requests for the outbox. Browsing: 30 HTTPS requests of about 20 KB per order through CloudFront, and 32 requests per order through AWS WAF. Catalogue scale-out: 6 extra tasks of 0.5 vCPU and 1 GB (Arm) for 12 hours on each sale day. Pre-warming from the starting 4,000 to 8,000 write units a second. One load test: 15 minutes at 400 orders a second. List prices in ap-south-1, before free allowances.',
      {
        type: 'table',
        caption: 'What the three sale days cost',
        head: ['Line', 'Quantity', 'Cost'],
        rows: [
          [
            'Order path, variable',
            '2.4 million orders',
            '{{cost:(apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + eventbridge.pipes.million * 0.001) * 2400}}'
          ],
          [
            'CloudFront requests and data',
            '72 million requests, about 1,440 GB',
            '{{cost:cloudfront.india.https.10k * 7200 + cloudfront.india.gb * 1440}}'
          ],
          ['AWS WAF requests', '76.8 million', '{{cost:waf.requests.million * 76.8}}'],
          [
            'Catalogue scale-out',
            '216 task-hours',
            '{{cost:216 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}}'
          ],
          ['Pre-warming `kl-orders`', '4,000 write units, once', '{{cost:ddb.wcu.hour * 4000}}'],
          [
            'Load test two weeks before',
            '360,000 orders',
            '{{cost:(apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + eventbridge.pipes.million * 0.001) * 360}}'
          ],
          [
            '**Total for the sale**',
            '',
            '**{{cost:(apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + eventbridge.pipes.million * 0.001) * 2760 + cloudfront.india.https.10k * 7200 + cloudfront.india.gb * 1440 + waf.requests.million * 76.8 + 216 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm) + ddb.wcu.hour * 4000}}**'
          ]
        ]
      },
      `**Reading it.** The order path costs {{cost:apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + eventbridge.pipes.million * 0.001}} per 1,000 orders, and Step Functions Standard is most of it: 8,000 transitions cost {{cost:sfn.standard.1k * 8}} of that. At the edge, CloudFront data transfer is the largest line. The fixed monthly items (Cognito users, keys, alarms) do not change for the sale, so the cost per 1,000 orders including the edge, {{cost:(apigw.http.million * 0.002 + lambda.requests.million * 0.007 + lambda.gbsecond.arm * 420 + ddb.ondemand.wru.million * 0.017 + ddb.ondemand.rru.million * 0.0045 + sfn.standard.1k * 8 + eventbridge.events.million * 0.001 + sqs.standard.million * 0.009 + cloudwatch.logs.ingest.gb * 0.0097 + data.internet.out.gb * 0.0038 + eventbridge.pipes.million * 0.001) + (cloudfront.india.https.10k * 7200 + cloudfront.india.gb * 1440 + waf.requests.million * 76.8) / 2400}}, is the number to quote to finance.

The cheapest large saving is not a sale-time change: fewer transitions per order (merge Pass states, a shorter payment polling loop) or an Express workflow for the parts that finish within five minutes. Do it after the sale, with measured data.`,
      {
        type: 'widget',
        widget: 'cost-estimator',
        preset: 'orders-per-1000',
        caption: 'Change the per-order quantities, for example the transitions per order, and watch the cost per 1,000 orders move.'
      }
    ],
    followups: [
      {
        q: 'Why not switch kl-orders to provisioned capacity with auto scaling for the sale?',
        a: 'Auto scaling reacts after two minutes above target and then takes minutes to apply, so the 10:00 burst would throttle first. A scheduled high minimum would work and can be cheaper for steady hours, but it is paid all day. On-demand with pre-warmed warm throughput absorbs the bursts and costs nothing extra when traffic falls.'
      },
      {
        q: 'The payment gateway can take only 100 payments a second. What changes?',
        a: 'Payments become the bottleneck, so the saga must not start faster than the gateway can serve. Put the saga starts behind a queue drained by a consumer with capped concurrency, keep orders PENDING_PAYMENT with an honest status in the app, and use backoff with jitter so retries do not add load. Agree a sale-time limit with the provider in advance.'
      },
      {
        q: 'Which single change protects the sale most for the least effort?',
        a: 'Raising the quotas and pre-warming the table: an afternoon of work that removes the hard limits the bursts would hit. Without them, the rest of the design never gets the chance to work.'
      },
      {
        q: 'How would you know during the sale that it is going wrong, before store owners call?',
        a: 'Alarms on the customer path (5xx rate and p99 of POST /orders), on every throttle metric of the table rows above, and on the age of the oldest message in each queue, all on the kl-orders dashboard; plus a canary that places a test order every minute.'
      }
    ]
  },
  {
    id: 'design-02',
    title: 'A file-upload and processing service for invoices',
    minutes: 45,
    brief: `Every delivery to a kirana store comes with a paper or PDF invoice from the distributor. KiranaLoop wants store owners to upload it from the app, have it checked and matched to the order automatically, and keep it safely for as long as finance requires. Today invoices arrive as photos in chat messages and as spreadsheets, and nobody trusts them.

Design the upload and processing service on AWS: how files get in, how they are checked, how they are matched to orders, how they are kept, and what it costs. Build on what the course has already designed for \`kl-invoices-<suffix>\` in {{lesson:m06-l3}}.`,
    requirements: [
      'Store owners upload a PDF or a phone photo (JPEG) of each invoice, up to 10 MB, over patchy 4G: about 20,000 a day, 100,000 on a sale day',
      'Nothing is public, and files never pass through the API or a function on the way in',
      'Every file is scanned for malware before any person or system opens it',
      'The invoice is matched to its order (ORD-…) and the store sees "accepted" or "please upload again" within 2 minutes',
      'Accepted invoices cannot be changed or deleted for the retention period finance sets (assume 8 years) and survive the loss of the Mumbai Region',
      'Retries and duplicate events never create two invoice records',
      'The cost per 1,000 invoices and the storage cost after one year are known'
    ],
    model: [
      `### The path of one invoice
1. **Ask for permission.** The app calls \`POST /invoices/upload-url\` on \`kl-orders-api\` with the store owner's JWT. The function \`kl-invoice-upload-url\` reads the store ID from the token's claims, never from the request body, and returns a {{term:presigned URL}} for a **presigned POST** that lives 5 minutes. Its policy fixes the key to \`incoming/ST-PUN-0042/<random id>\`, allows only \`application/pdf\` or \`image/jpeg\`, and sets \`content-length-range\` to 10 MB ({{lesson:m06-l5}}). A presigned PUT cannot limit the size; a POST policy can.
2. **Upload straight to S3.** The phone sends the file to the upload bucket \`kl-invoice-uploads-<suffix>\`. HTTP APIs accept at most 10 MB and synchronous Lambda payloads 6 MB, so routing bytes through the API would fail for large photos and pay twice for every byte.
3. **Scan before anyone reads.** GuardDuty Malware Protection for S3 scans each new object under \`incoming/\`, tags it \`GuardDutyMalwareScanStatus\` (\`NO_THREATS_FOUND\`, \`THREATS_FOUND\`, \`UNSUPPORTED\`, …) and sends the result to the default EventBridge bus. The upload bucket's policy denies \`s3:GetObject\` unless that tag says \`NO_THREATS_FOUND\`, so even a bug cannot open an unscanned file.
4. **Process clean files.** An EventBridge rule on the default bus forwards clean results to \`kl-invoice-q\` (with \`kl-invoice-dlq\`); \`kl-invoice-processor\` (Java 25) reads the file, checks that it really is a PDF or JPEG, reads the PDF's text layer for the invoice number, the amount and the order ID, and matches it to the order in \`kl-orders\`. Photos and unreadable PDFs get the status \`NEEDS_REVIEW\` for the back office; adding an OCR service is a later step.
5. **Keep the record.** For a match, the processor copies the file to \`kl-invoices-<suffix>/invoices/2026/12/ORD-2026-000187.pdf\` and writes the item \`PK=STORE#ST-PUN-0042, SK=INVOICE#ORD-2026-000187\` with \`attribute_not_exists(SK)\`, then publishes \`InvoiceAccepted\` to \`kl-orders-bus\`. The app shows the status on the order screen it already polls.`,
      {
        type: 'diagram',
        id: 'design-02-d1',
        title: 'Invoice upload, scan and processing',
        desc: 'The store owner\'s phone first asks kl-orders-api for an upload URL; the function kl-invoice-upload-url signs a presigned POST that lives five minutes and limits size, type and key. The phone then uploads the file directly to the upload bucket kl-invoice-uploads, under incoming/, where objects expire after seven days. GuardDuty Malware Protection scans every new object and sends the result to the default EventBridge bus; the bucket policy blocks reads of any object not tagged NO_THREATS_FOUND. Clean results go to the queue kl-invoice-q; threats go to the security team\'s alert topic. The function kl-invoice-processor reads the clean file, matches it to the order, writes an INVOICE item to the kl-orders table, copies the file into kl-invoices, which has versioning, Object Lock in compliance mode, SSE-KMS and replication to Hyderabad, and publishes InvoiceAccepted to kl-orders-bus.',
        w: 6,
        h: 4,
        groups: [
          { label: 'ap-south-1 (Mumbai)', from: [1, 0], to: [5, 3], kind: 'region' }
        ],
        nodes: [
          { id: 'phone', label: 'Store owner\'s phone', sub: 'KiranaLoop app', icon: 'phone', at: [0, 1] },
          { id: 'api', label: 'kl-orders-api', sub: 'POST /invoices/upload-url', icon: 'api', at: [1, 1] },
          { id: 'signer', label: 'kl-invoice-upload-url', sub: 'presigned POST, 5 min', icon: 'function', at: [1, 2] },
          { id: 'uploads', label: 'kl-invoice-uploads', sub: 'incoming/, expires in 7 days', icon: 'bucket', at: [2, 0] },
          { id: 'scan', label: 'GuardDuty scan', sub: 'Malware Protection for S3', icon: 'shield', at: [3, 0] },
          { id: 'bus', label: 'Default event bus', sub: 'scan results', icon: 'bus', at: [4, 0] },
          { id: 'alert', label: 'Security alerts', sub: 'THREATS_FOUND', icon: 'alarm', at: [5, 0], tone: 'bad' },
          { id: 'queue', label: 'kl-invoice-q', sub: 'with a DLQ', icon: 'queue', at: [4, 1] },
          { id: 'table', label: 'kl-orders', sub: 'INVOICE# items', icon: 'table', at: [3, 2] },
          { id: 'proc', label: 'kl-invoice-processor', sub: 'check, match, copy', icon: 'function', at: [4, 2], tone: 'accent' },
          { id: 'events', label: 'kl-orders-bus', sub: 'InvoiceAccepted', icon: 'bus', at: [5, 2] },
          { id: 'records', label: 'kl-invoices', sub: 'Object Lock, SSE-KMS, CRR', icon: 'bucket', at: [4, 3], tone: 'accent' }
        ],
        edges: [
          { from: 'phone', to: 'api', label: '1 ask for a URL' },
          { from: 'api', to: 'signer' },
          { from: 'phone', to: 'uploads', label: '2 POST the file' },
          { from: 'uploads', to: 'scan', label: 'new object' },
          { from: 'scan', to: 'bus', label: 'result' },
          { from: 'bus', to: 'alert', label: 'threats', style: 'dashed' },
          { from: 'bus', to: 'queue', label: 'clean' },
          { from: 'queue', to: 'proc' },
          { from: 'proc', to: 'table', label: 'conditional write' },
          { from: 'proc', to: 'events', label: 'publish' },
          { from: 'proc', to: 'records', label: 'copy' }
        ]
      },
      `### Why two buckets
\`kl-invoices-<suffix>\` already has versioning, Object Lock in compliance mode with finance's retention as the default, lifecycle rules, and replication with Replication Time Control to \`kl-invoices-dr-<suffix>\` in Hyderabad plus a locked copy in a backup account ({{lesson:m06-l3}}). A default retention applies to every new object version, so if uploads landed there, a malware file or a photo of the wrong document could not be deleted for eight years, by anyone. Uploads therefore land in a plain bucket whose lifecycle rule expires \`incoming/\` after 7 days, and only clean, matched invoices are copied into the locked one.

### Duplicates, retries and failure
- Scan results and S3 events are delivered at least once, and store owners tap "upload" twice. The conditional write on \`INVOICE#ORD-…\` accepts the first copy; later ones are marked \`DUPLICATE\` and expire with the upload bucket.
- \`kl-invoice-processor\` uses partial batch responses and a visibility timeout of six times its own timeout ({{lesson:m09-l1}}). A file that fails three times parks in \`kl-invoice-dlq\` with an alarm.
- If GuardDuty is slow, files wait unread in \`incoming/\`; nothing downstream sees an unscanned file.

### Security
Block Public Access on both buckets; a bucket policy that denies requests without \`aws:SecureTransport\`; SSE-KMS with S3 Bucket Keys and the key behind \`alias/kl-app\`. Least privilege per role: the signer may only create objects under \`incoming/\` (and use the key through S3); the processor may read clean objects under \`incoming/\`, write under \`invoices/\` and write \`INVOICE#\` items; nobody, including administrators, can overwrite or delete a locked invoice. CloudTrail data events on \`kl-invoices-<suffix>\` record who read which invoice.`,
      {
        type: 'callout',
        kind: 'prod',
        title: 'What to check before you commit',
        md: 'GuardDuty Malware Protection for S3 can run without the rest of GuardDuty, scans each new object, and delivers results to EventBridge at least once. It is billed per GB scanned and per object evaluated; for small files like these, check both rates on the pricing page. Scanning happens after the upload, so the design must keep files unreadable until the result arrives: that is the job of the tag-based bucket policy.'
      }
    ],
    cost: [
      '**Assumptions.** 20,000 invoices a day, 600,000 a month, averaging 300 KB. Per invoice: one API request; two Lambda invocations (the signer at 512 MB for 50 ms, the processor at 1,024 MB for 1.5 s, Arm); three PUT-class S3 requests (upload, copy, the scanner\'s tag) and two GETs (scanner and processor); 0.3 MB scanned; three queue requests; one custom event; two write units; 2 KB of logs. Storage: 180 GB of new invoices a month, kept in S3 Standard for 90 days and then in Glacier Instant Retrieval; the replica in Hyderabad in Standard-IA (Hyderabad prices assumed equal to Mumbai\'s); uploads expire after 7 days. Replication\'s own requests are left out. List prices in ap-south-1, before free allowances.',
      {
        type: 'table',
        caption: 'Invoice service cost',
        head: ['Line', 'Quantity', 'Cost'],
        rows: [
          [
            'Per 1,000 invoices, variable',
            'requests, compute, scanning (per GB), queue, events, logs',
            '{{cost:apigw.http.million * 0.001 + lambda.requests.million * 0.002 + lambda.gbsecond.arm * 1525 + s3.put.1k * 3 + s3.get.1k * 2 + guardduty.malware.s3.gb * 0.3 + sqs.standard.million * 0.003 + eventbridge.events.million * 0.001 + ddb.ondemand.wru.million * 0.002 + cloudwatch.logs.ingest.gb * 0.002}}'
          ],
          [
            'A month of variable cost',
            '600,000 invoices',
            '{{cost:(apigw.http.million * 0.001 + lambda.requests.million * 0.002 + lambda.gbsecond.arm * 1525 + s3.put.1k * 3 + s3.get.1k * 2 + guardduty.malware.s3.gb * 0.3 + sqs.standard.million * 0.003 + eventbridge.events.million * 0.001 + ddb.ondemand.wru.million * 0.002 + cloudwatch.logs.ingest.gb * 0.002) * 600}}'
          ],
          [
            'GuardDuty per-object charge',
            '600,000 objects evaluated',
            'Not in the course\'s price table: take the ap-south-1 rate from the GuardDuty pricing page'
          ],
          [
            'Storage in month 12',
            '540 GB Standard, 1,620 GB Glacier Instant Retrieval, 2,160 GB replica, 180 GB replicated that month, 42 GB of uploads',
            '{{cost:s3.standard.gbmonth * 540 + s3.glacier-ir.gbmonth * 1620 + s3.standard-ia.gbmonth * 2160 + 180 * (data.interregion.gb + s3.rtc.transfer.gb) + s3.standard.gbmonth * 42}}'
          ],
          [
            '**Month 12, without the per-object charge**',
            '',
            '**{{cost:(apigw.http.million * 0.001 + lambda.requests.million * 0.002 + lambda.gbsecond.arm * 1525 + s3.put.1k * 3 + s3.get.1k * 2 + guardduty.malware.s3.gb * 0.3 + sqs.standard.million * 0.003 + eventbridge.events.million * 0.001 + ddb.ondemand.wru.million * 0.002 + cloudwatch.logs.ingest.gb * 0.002) * 600 + s3.standard.gbmonth * 540 + s3.glacier-ir.gbmonth * 1620 + s3.standard-ia.gbmonth * 2160 + 180 * (data.interregion.gb + s3.rtc.transfer.gb) + s3.standard.gbmonth * 42}}**'
          ]
        ]
      },
      '**Reading it.** Per invoice the variable cost is tiny. Storage grows every month and by month 12 costs more than the processing, with the Hyderabad replica and its replication charges about two thirds of it. The lifecycle rule already does most of the saving (Glacier Instant Retrieval costs {{price:s3.glacier-ir.gbmonth}} against {{price:s3.standard.gbmonth}} for Standard). The line to check first is the per-object scanning charge, because it grows with the number of files, not their size.'
    ],
    followups: [
      {
        q: 'Why not let the app send the file to the API and have Lambda write it to S3?',
        a: 'HTTP APIs take at most 10 MB and synchronous Lambda payloads 6 MB, so large photos fail; every byte is paid for twice and holds a function for the whole slow 4G upload. A presigned POST moves the bytes straight to S3, with the authorisation decided by the signer and the size, type and key fixed by the policy.'
      },
      {
        q: 'Could a store owner overwrite or read another store\'s invoice through the upload URL?',
        a: 'No. The signer takes the store ID from the JWT and fixes the key prefix to that store with a random object name, the URL lives five minutes and allows one POST, uploads land in a bucket nobody reads until the scan, and accepted invoices live in a locked bucket that only the processor writes to.'
      },
      {
        q: 'Finance asks you to shorten the retention of invoices already stored. What can you do?',
        a: 'Nothing for those objects: compliance mode cannot be shortened or removed, even by the root user, which is the point of it. You can lower the default for new objects. That is why the retention value is agreed with finance in writing before Object Lock is switched on.'
      }
    ]
  },
  {
    id: 'design-03',
    title: 'A multi-tenant SaaS on AWS with per-tenant isolation',
    minutes: 45,
    brief: `KiranaLoop wants to sell its order platform to other distributor networks as a product: each distributor becomes a **tenant** with its own stores, catalogue, orders and brand, on one platform that KiranaLoop runs. About 200 small distributors are expected in the first year. Three large chains are also interested, and each wants a contract that says its data is never stored with anyone else's.

Design the multi-tenant platform: how tenants are separated, how a request knows its tenant, how one tenant is kept from slowing the others, how tenants are added, and what each kind of tenant costs.`,
    requirements: [
      'About 200 standard tenants of up to 500 stores each, and 3 premium tenants of up to 8,000 stores each, in year one',
      'No tenant can read or change another tenant\'s data, even through a bug in application code, and the team can prove it',
      'Premium tenants: data stores and encryption keys of their own, by contract',
      'One tenant\'s sale must not slow the others',
      'A standard tenant is ready in under 10 minutes without a deployment; a premium tenant within a day',
      'The monthly cost of each tenant is known, so the tiers can be priced',
      'All data stays in ap-south-1; a team of six engineers runs it'
    ],
    model: [
      `### Choose the isolation model per tier
AWS's multi-tenant guidance names three models. A **silo** gives each tenant its own stack and data: the strongest isolation and the highest cost per tenant. A **pool** shares everything and separates tenants by keys and policies: the cheapest and the most work to make safe. A **bridge** shares some layers and separates others. Most products end up with tiers, and so does this one:

- **Standard tenants: pool.** One shared stack in the platform account: one API, one set of functions and one table, \`kl-saas-orders\`, whose keys start with the tenant (\`PK=TENANT#t-0042#STORE#ST-PUN-0042\`).
- **Premium tenants: silo.** A separate AWS account per premium tenant in KiranaLoop's organisation ({{lesson:m13-l3}}), with the same CDK app deployed into it with that tenant's parameters. Their tables, buckets and KMS keys exist only in their account, which is exactly what their contract asks for.

### How a request knows its tenant
The Cognito user pool carries an immutable custom attribute, \`custom:tenantId\`, written by onboarding and never by the user, so it arrives in every JWT. The JWT authorizer checks the token; the function reads the tenant **only from the token's claims**, never from a path, header or body that the caller controls. Premium tenants can federate their own identity provider into their own user pool.

### Isolation that does not depend on application code
A bug in one query must not leak another tenant's orders, so the shared functions do not use their own broad role for data. For each request they use credentials scoped to the tenant: the function assumes \`kl-tenant-access\` with a session tag \`tenant=t-0042\` (the role's trust policy allows \`sts:TagSession\` only for that tag key), and caches those credentials per tenant for their lifetime. The role's policy works only on that tenant's data:

- **DynamoDB:** \`dynamodb:LeadingKeys\` with \`ForAllValues:StringLike\` = \`TENANT#\${aws:PrincipalTag/tenant}#*\`, plus a \`Null\` condition requiring the key to be present, and no \`Scan\` at all ({{lesson:m02-l1}}). GSI keys start with the tenant too, and an integration test tries to read another tenant's items through the table and every index.
- **S3:** objects only under \`arn:aws:s3:::kl-saas-files-<suffix>/tenants/\${aws:PrincipalTag/tenant}/*\`.
- **KMS:** pooled data is encrypted with one key, with the encryption context \`tenant\`, and the policy requires \`kms:EncryptionContext:tenant\` to equal the principal's tag ({{lesson:m02-l6}}).

Now a coding mistake returns an access-denied error instead of another tenant's data, and CloudTrail records which tenant session asked.`,
      {
        type: 'diagram',
        id: 'design-03-d1',
        title: 'Pooled standard tenants and siloed premium tenants',
        desc: 'Store owners of every tenant reach CloudFront and AWS WAF, which applies rate limits per tenant. Requests for standard tenants go to the shared orders API in the platform account. The API\'s JWT authorizer checks the token issued by the Cognito user pool, which carries the tenant ID as an immutable custom attribute. The shared order functions read the tenant from the token, ask AWS STS for credentials of the role kl-tenant-access with a session tag for that tenant, and use those credentials for every data call. With them they can reach only that tenant\'s items in the shared table kl-saas-orders, whose partition keys start with the tenant, only that tenant\'s prefix in the bucket kl-saas-files, and only data encrypted with that tenant\'s encryption context under the pooled KMS key. Metering records orders and requests per tenant. Requests for a premium tenant are routed by host name to a separate account, where the same stack runs with its own table and its own KMS key. An onboarding workflow creates standard tenants in minutes and premium accounts within a day.',
        w: 6,
        h: 5,
        groups: [
          { label: 'Platform account (pool)', from: [2, 0], to: [5, 3], kind: 'account' },
          { label: 'Premium tenant account (silo)', from: [2, 4], to: [5, 4], kind: 'account' }
        ],
        nodes: [
          { id: 'users', label: 'Store owners', sub: 'of every tenant', icon: 'users', at: [0, 1] },
          { id: 'edge', label: 'CloudFront + AWS WAF', sub: 'rate limit per tenant', icon: 'cdn', at: [1, 1] },
          { id: 'idp', label: 'Cognito user pool', sub: 'custom:tenantId', icon: 'user-pool', at: [2, 0] },
          { id: 'sts', label: 'AWS STS', sub: 'AssumeRole, tenant tag', icon: 'key', at: [3, 0] },
          { id: 'api', label: 'Orders API', sub: 'JWT authorizer', icon: 'api', at: [2, 1] },
          { id: 'fn', label: 'Order functions', sub: 'tenant from the token', icon: 'function', at: [3, 1], tone: 'accent' },
          { id: 'table', label: 'kl-saas-orders', sub: 'PK starts TENANT#t-0042', icon: 'table', at: [4, 1], tone: 'accent' },
          { id: 'kms', label: 'Pooled KMS key', sub: 'encryption context tenant', icon: 'key', at: [5, 1] },
          { id: 'meter', label: 'Metering', sub: 'EMF metrics per tenant', icon: 'monitor', at: [2, 2], tone: 'muted' },
          { id: 'files', label: 'kl-saas-files', sub: 'prefix tenants/t-0042/', icon: 'bucket', at: [3, 2] },
          { id: 'onboard', label: 'Tenant onboarding', sub: 'Step Functions', icon: 'workflow', at: [2, 3], tone: 'muted' },
          { id: 'silo', label: 'Same stack', sub: 'deployed per premium tenant', icon: 'account', at: [2, 4] },
          { id: 'silodb', label: 'Own table', sub: 'own data', icon: 'db', at: [3, 4] },
          { id: 'silokey', label: 'Tenant\'s own key', sub: 'customer managed', icon: 'lock', at: [4, 4] }
        ],
        edges: [
          { from: 'users', to: 'edge', label: 'HTTPS' },
          { from: 'edge', to: 'api', label: 'standard tenants' },
          { from: 'edge', to: 'silo', label: 'premium host names', style: 'dashed' },
          { from: 'api', to: 'idp', label: 'JWKS', style: 'dashed' },
          { from: 'api', to: 'fn' },
          { from: 'fn', to: 'sts', label: 'tenant credentials' },
          { from: 'fn', to: 'table', label: 'LeadingKeys' },
          { from: 'table', to: 'kms', style: 'dotted' },
          { from: 'fn', to: 'files', label: 'own prefix' },
          { from: 'silo', to: 'silodb' },
          { from: 'silodb', to: 'silokey', style: 'dotted' }
        ]
      },
      `### Noisy neighbours
- **At the edge:** a rate-based rule in AWS WAF aggregated on a header carrying the tenant ID, so one tenant's flood is limited before it costs anything ({{lesson:m04-l5}}).
- **In compute:** reserved concurrency for the shared order functions, so background work cannot starve them; each premium silo has its own account quotas, which is part of what they pay for.
- **In data:** tenant-first keys spread load across partitions, and a big tenant's busiest store is still one partition key among many. Watch Contributor Insights per tenant prefix during sales.
- **In queues:** messages carry the tenant as their \`MessageGroupId\`, which makes a standard queue a fair queue: when one tenant floods it, SQS returns the other tenants' messages first ({{lesson:m09-l1}}).

### Onboarding and operations
A standard tenant is data, not infrastructure: the \`kl-tenant-onboarding\` workflow writes the tenant's profile item, creates its first admin user with the tenant attribute, registers its host name and sets its limits. That takes minutes and no deployment. A premium tenant is a new account: create it in the organisation, then let the pipeline deploy the same CDK stacks into it ({{lesson:m11-l5}}), in a day. One pipeline deploys every release in waves: the pool first, then each silo, with the ability to stop between them.

### Cost per tenant
Silo costs are visible per account in Cost Explorer. Pool costs are shared, so meter them: the functions publish orders and requests per tenant as Embedded Metric Format metrics ({{lesson:m12-l1}}), and finance splits the shared bill by each tenant's share of orders. Keep metrics per tenant few, because each one is a billed custom metric.`
    ],
    cost: [
      '**Assumptions.** A silo runs the same stack as the pool with low traffic: one customer managed key, one secret, 12 alarms, its own web ACL with 5 rules, a dashboard, a hosted zone, an ALB and two catalogue tasks of 0.5 vCPU and 1 GB (Arm) running all month. A standard tenant has 500 store owners who sign in each month, beyond the user pool\'s free allowance (KiranaLoop\'s own 20,000 stores already use it), and 3 custom metrics for metering. Order traffic costs the same per 1,000 orders in both models (lesson 13.5\'s figure). List prices in ap-south-1.',
      {
        type: 'table',
        caption: 'Monthly cost per tenant before traffic',
        head: ['Line', 'Silo (premium tenant)', 'Pool (standard tenant)'],
        rows: [
          [
            'Keys, secrets, alarms, dashboard, DNS',
            '{{cost:kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + cloudwatch.dashboard.month + route53.zone.month}}',
            'shared'
          ],
          ['Web ACL and rules (from 1 February 2027 WAF charges per protected resource instead: {{cost:waf.protected.resource.hour * 730}} a month for the ALB)', '{{cost:waf.webacl.month + waf.rule.month * 5}}', 'shared'],
          [
            'ALB and two catalogue tasks',
            '{{cost:elb.alb.hour * 730 + 1460 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}}',
            'shared'
          ],
          [
            'Store owners signing in (Cognito Essentials)',
            'in the tenant\'s own user pool',
            '{{cost:cognito.essentials.mau * 500}}'
          ],
          ['Metering metrics', 'per account, in Cost Explorer', '{{cost:cloudwatch.metric.month * 3}}'],
          [
            '**Fixed cost per tenant per month**',
            '**{{cost:kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + waf.webacl.month + waf.rule.month * 5 + cloudwatch.dashboard.month + route53.zone.month + elb.alb.hour * 730 + 1460 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}}**',
            '**{{cost:cognito.essentials.mau * 500 + cloudwatch.metric.month * 3}}**'
          ]
        ]
      },
      '**Reading it.** A silo carries about {{cost:kms.key.month + secrets.secret.month + cloudwatch.alarm.month * 12 + waf.webacl.month + waf.rule.month * 5 + cloudwatch.dashboard.month + route53.zone.month + elb.alb.hour * 730 + 1460 * (0.5 * fargate.vcpu.hour.arm + fargate.gb.hour.arm)}} a month before its first order, mostly the load balancer and the always-on tasks, while a pooled tenant\'s fixed cost is its users and its metrics. Price the premium tier above the silo\'s fixed cost plus support, and the standard tier per store or per order. The pool\'s shared fixed cost (its own load balancer, tasks and web ACL) is paid once for all 200 tenants. If a premium tenant\'s traffic is low, a cheaper silo can drop the always-on catalogue tasks and serve the catalogue from Lambda behind the same API.'
    ],
    followups: [
      {
        q: 'Why not give every tenant its own account, so isolation is trivially true?',
        a: 'Two hundred accounts mean two hundred stacks to deploy, patch, monitor and pay a fixed cost for, which a six-person team cannot carry and small tenants will not pay for. Silo the tenants whose contracts or traffic justify it, pool the rest, and make the pool safe with tenant-scoped credentials rather than trust in code.'
      },
      {
        q: 'A developer writes a query without the tenant prefix. What happens?',
        a: 'With tenant-scoped credentials the request carries the session tag, and the LeadingKeys condition does not match a key outside that tenant, so DynamoDB returns an access-denied error. The integration test that reads across tenants catches it before release, and CloudTrail shows which session tried.'
      },
      {
        q: 'A standard tenant grows to 6,000 stores and wants a contract like the premium ones. How do you move it?',
        a: 'Create its account, deploy the stack, then copy its items (everything under its TENANT# prefix) and files with a migration job, keep writing to both during a short dual-write window, switch its host name, and delete its pooled data after verification. Tenant-first keys are what make the move a bounded copy instead of a hunt.'
      }
    ]
  },
  {
    id: 'design-04',
    title: 'DR for a payments service with an RPO of one minute',
    minutes: 45,
    brief: `KiranaLoop is adding its own payments service, \`kl-payments\`, between the order saga and the UPI payment providers. It records every collect request, every provider callback and every refund in a ledger, and finance reconciles the ledger with the providers' settlement files every night. A Region-wide failure in Mumbai would stop every order, so the business has set targets: lose at most **one minute** of ledger writes (RPO) and be unable to take payments for at most **15 minutes** (RTO).

Design the disaster recovery for \`kl-payments\` in Hyderabad, say how a failover runs, how you prove it works, and what the standby costs. The rest of KiranaLoop already has a pilot light in Hyderabad ({{lesson:m13-l2}}).`,
    requirements: [
      'RPO of 1 minute for the ledger and RTO of 15 minutes for taking payments if ap-south-1 is lost; no data loss when an Availability Zone fails',
      'Recovery Region ap-south-2 (Hyderabad), opt-in; payment data stays in India',
      'About 5 payments a second normally and 50 at a sale peak; each payment writes 3 to 5 ledger rows',
      'Providers call back to fixed HTTPS addresses, and some allow-list the IP addresses our requests come from',
      'No double charge and no lost payment across a failover: every collect request carries an idempotency key, and the provider is the source of truth for what was paid',
      'The on-call engineer can decide and start a failover within 5 minutes, using only Hyderabad and global services',
      'The standby costs a stated, small share of production each month, and the plan is tested every quarter, failback included'
    ],
    model: [
      `### Choose the strategy from the targets
An RPO of one minute rules out backup and restore and anything that copies data every few minutes. An RTO of 15 minutes leaves no time to create databases, load balancers or roles during the event, and little time to start compute from zero: a pilot light would spend most of its 15 minutes scaling. Active/active would mean two ledgers accepting writes at once, which needs a conflict-free ledger design that the targets do not require. So: **warm standby**, a smaller but fully working copy that only scales up and takes the traffic ({{lesson:m13-l2}}).`,
      {
        type: 'table',
        caption: 'kl-payments, component by component',
        head: ['Component', 'Mumbai (primary)', 'Hyderabad (warm standby)', 'How it meets the targets'],
        rows: [
          [
            'Ledger',
            'Aurora PostgreSQL writer and reader, Multi-AZ',
            '{{term:Aurora Global Database}} secondary cluster with one instance',
            'Storage-level replication with a typical lag under a second; `rds.global_db_rpo` = 60 caps the RPO'
          ],
          [
            'Idempotency keys and payment status',
            '`kl-payment-keys`, DynamoDB',
            'Replica of the {{term:global table}}',
            'Replicates both ways, typically within a second; conditional writes stop a second charge'
          ],
          [
            'Service',
            '`kl-payments` on ECS Fargate, 4 tasks',
            '2 tasks, scaled to 4 on failover',
            'Already running and healthy, so failover is a scale-up'
          ],
          [
            'Entry point',
            'Global Accelerator endpoint group, traffic dial 100%',
            'Endpoint group, traffic dial 0%',
            'Static anycast addresses: providers\' callbacks keep working when the traffic moves'
          ],
          [
            'Outbound addresses',
            'NAT gateways with Elastic IPs',
            'NAT gateways with their own Elastic IPs',
            'Both sets are allow-listed by the providers in advance'
          ],
          [
            'Secrets and keys',
            'Secrets Manager, KMS',
            'Replica secrets, multi-Region key replicas',
            'Nothing needs Mumbai to start'
          ],
          ['Backups', '`kl-vault`', 'Copies in `kl-vault-dr`', 'Replicas copy mistakes; backups undo them']
        ]
      },
      {
        type: 'diagram',
        id: 'design-04-d1',
        title: 'kl-payments with a warm standby in Hyderabad',
        desc: 'UPI providers reach kl-payments through the static anycast addresses of Global Accelerator, which sends 100% of traffic to the Mumbai endpoint group and 0% to Hyderabad until a failover changes the traffic dials. In Mumbai, ap-south-1, a load balancer sends requests to kl-payments on ECS Fargate (four tasks), which writes the ledger to the Aurora PostgreSQL writer and idempotency keys to the DynamoDB global table kl-payment-keys, and backs up to the vault kl-vault. In Hyderabad, ap-south-2, the same load balancer and service run with two tasks; the Aurora Global Database secondary receives storage-level replication from Mumbai, typically within a second, and stays read-only until a failover; the kl-payment-keys replica replicates in both directions; and kl-vault-dr receives copies of the backups. During a failover the secondary cluster becomes the writer, the Hyderabad service scales to four tasks and the traffic dials move to Hyderabad.',
        w: 6,
        h: 4,
        groups: [
          { label: 'Mumbai · ap-south-1 (primary)', from: [2, 0], to: [3, 3], kind: 'region' },
          { label: 'Hyderabad · ap-south-2 (warm standby)', from: [4, 0], to: [5, 3], kind: 'region' }
        ],
        nodes: [
          { id: 'psp', label: 'UPI providers', sub: 'requests and callbacks', icon: 'internet', at: [0, 1] },
          { id: 'ga', label: 'Global Accelerator', sub: 'dials 100% / 0%', icon: 'router', at: [1, 1] },
          { id: 'lba', label: 'Load balancer', icon: 'lb', at: [2, 0] },
          { id: 'appa', label: 'kl-payments', sub: '4 tasks', icon: 'container', at: [2, 1], tone: 'accent' },
          { id: 'auroraa', label: 'Ledger writer', sub: 'Aurora PostgreSQL', icon: 'db', at: [2, 2], tone: 'accent' },
          { id: 'ddba', label: 'kl-payment-keys', sub: 'global table', icon: 'table', at: [3, 1] },
          { id: 'vaulta', label: 'kl-vault', sub: 'AWS Backup', icon: 'backup', at: [3, 3] },
          { id: 'lbb', label: 'Load balancer', icon: 'lb', at: [4, 0] },
          { id: 'appb', label: 'kl-payments', sub: '2 tasks, scales to 4', icon: 'container', at: [5, 1] },
          { id: 'aurorab', label: 'Ledger secondary', sub: 'read-only until failover', icon: 'db', at: [4, 2] },
          { id: 'ddbb', label: 'kl-payment-keys', sub: 'replica', icon: 'table', at: [4, 1] },
          { id: 'vaultb', label: 'kl-vault-dr', sub: 'backup copies', icon: 'backup', at: [5, 3] }
        ],
        edges: [
          { from: 'psp', to: 'ga', dir: '<->', label: 'HTTPS' },
          { from: 'ga', to: 'lba', label: '100%' },
          { from: 'ga', to: 'lbb', label: '0%', style: 'dashed' },
          { from: 'lba', to: 'appa' },
          { from: 'lbb', to: 'appb', style: 'dashed' },
          { from: 'appb', to: 'aurorab', label: 'after failover', style: 'dashed' },
          { from: 'appa', to: 'auroraa', label: 'ledger rows' },
          { from: 'appa', to: 'ddba', label: 'keys' },
          { from: 'auroraa', to: 'aurorab', label: 'lag under 1 s' },
          { from: 'ddba', to: 'ddbb', dir: '<->', label: 'both ways' },
          { from: 'appb', to: 'ddbb', style: 'dashed' },
          { from: 'vaulta', to: 'vaultb', label: 'copies' }
        ]
      },
      `### How the one-minute RPO is enforced, not hoped for
Aurora Global Database replicates asynchronously through dedicated infrastructure, with a lag that is typically under a second, so the RPO of a failover is typically a few seconds. For Aurora PostgreSQL, the cluster parameter \`rds.global_db_rpo\` turns "typically" into a promise: set to 60 in the **primary's** parameter group, it makes the primary pause commits whenever the secondary is more than 60 seconds behind. That is a trade-off to agree with the business: if the link between the Regions degrades, payments in a healthy Mumbai stop rather than risk more than a minute of loss. The parameter is dynamic, so the runbook says who may relax it and when. Keep the default in the **secondary's** parameter group: with only two Regions, a promoted cluster with no secondary of its own would otherwise pause every transaction. Alarm on \`AuroraGlobalDBRPOLag\` at 30 seconds and on the global table's \`ReplicationLatency\`. One more cost of the guarantee: Aurora PostgreSQL cannot take a major version upgrade while the RPO feature is on, so the upgrade runbook switches it off first.

### The failover runbook (target: decided in 5 minutes, done in 15)
1. **Detect and decide.** Alarms and AWS Health show Mumbai impaired; the pre-agreed trigger (for example, payment errors above 50% for 5 minutes with Mumbai impaired) lets the on-call engineer decide alone. The DR planner below shows why the decision, not the technology, usually breaks a 15-minute RTO.
2. **Promote the ledger.** \`aws rds failover-global-cluster --global-cluster-identifier kl-ledger --target-db-cluster-identifier <Hyderabad cluster ARN> --allow-data-loss\`, run from Hyderabad.
3. **Scale and switch.** Scale \`kl-payments\` in Hyderabad to 4 tasks, then set the traffic dials to 0% for Mumbai and 100% for Hyderabad.
4. **Reconcile the gap.** For every collect request created in the last few minutes before the failure, ask the provider for its status by idempotency key and complete the ledger; providers also retry callbacks that failed. The provider is the source of truth, so a lost row is recovered, never guessed.
5. **Fail back later**, in a quiet hour: when Mumbai is healthy it rejoins as a secondary, and a planned switchover, which has an RPO of zero, moves the writer back.`,
      {
        type: 'widget',
        widget: 'dr-planner',
        preset: 'payments-rpo-1min',
        caption: 'Step through the failover timeline: note which step dominates the RTO and how a pre-agreed decision changes it.'
      },
      `### Proving it
Every quarter, a planned switchover to Hyderabad and back during a quiet hour proves the runbook, the dials, the allow-listed addresses and the scaled service, at an RPO of zero. Once a year, a real failover drill in a production-like environment measures the RPO and RTO with a heartbeat writer, the method of the Module 13 lab. Record each drill's numbers in the risk register.`
    ],
    cost: [
      '**Assumptions.** The standby in Hyderabad runs all month: one Aurora PostgreSQL db.r8g.large instance in the secondary cluster, 60 million replicated write I/Os, 50 GB of ledger storage and about 20 GB of Aurora replication traffic; the global table replica takes 3 million replicated writes and holds 2 GB (DynamoDB charges no cross-Region transfer for global tables); two `kl-payments` tasks of 1 vCPU and 2 GB (Arm); a load balancer; two NAT gateways with their Elastic IPs; two replica secrets and a replica key; 10 alarms; 50 GB of copied snapshots. Hyderabad prices are assumed equal to the Mumbai prices this course has verified; check the real ap-south-2 prices in the Pricing Calculator.',
      {
        type: 'table',
        caption: 'What the warm standby costs each month',
        head: ['Line', 'Cost'],
        rows: [
          [
            'Aurora secondary: instance, replicated writes, storage, transfer',
            '{{cost:aurora.pg.r8g.large.hour * 730 + aurora.global.rwio.million * 60 + aurora.storage.gbmonth * 50 + data.interregion.gb * 20}}'
          ],
          [
            'Global table replica: replicated writes and storage (DynamoDB charges no cross-Region transfer for global tables)',
            '{{cost:ddb.global.rwru.million * 3 + ddb.storage.gbmonth * 2}}'
          ],
          ['Two standby tasks', '{{cost:1460 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm)}}'],
          ['Load balancer (hours only)', '{{cost:elb.alb.hour * 730}}'],
          ['Two NAT gateways with Elastic IPs', '{{cost:2 * 730 * (vpc.nat.zonal.hour + vpc.ipv4.hour)}}'],
          [
            'Secrets, key, alarms, snapshot copies',
            '{{cost:secrets.secret.month * 2 + kms.key.month + cloudwatch.alarm.month * 10 + rds.snapshot.gbmonth * 50}}'
          ],
          [
            '**Standby per month**',
            '**{{cost:aurora.pg.r8g.large.hour * 730 + aurora.global.rwio.million * 60 + aurora.storage.gbmonth * 50 + data.interregion.gb * 20 + ddb.global.rwru.million * 3 + ddb.storage.gbmonth * 2 + 1460 * (fargate.vcpu.hour.arm + 2 * fargate.gb.hour.arm) + elb.alb.hour * 730 + 2 * 730 * (vpc.nat.zonal.hour + vpc.ipv4.hour) + secrets.secret.month * 2 + kms.key.month + cloudwatch.alarm.month * 10 + rds.snapshot.gbmonth * 50}}**'
          ],
          [
            'Global Accelerator (serves both Regions)',
            '{{cost:ga.accelerator.hour * 730}} plus its data transfer premium, priced on its own page'
          ]
        ]
      },
      '**Reading it.** The Aurora instance in Hyderabad is the largest line, and it is what buys the fast failover. A headless secondary (storage only, no instance) is cheaper, because Aurora PostgreSQL can fail over to it and the instance is created afterwards, but that adds the instance\'s start-up to the RTO; measure it in a drill before you take that saving. The NAT gateways come second: they are kept so the allow-listed addresses work at once.'
    ],
    followups: [
      {
        q: 'Why not run active/active in both Regions and remove failover?',
        a: 'Two Regions writing one ledger need conflict-free updates, for example by giving each Region its own accounts, and every reconciliation would span both. That doubles cost and complexity to buy an RTO near zero, which the business did not ask for. Warm standby meets one minute and fifteen minutes.'
      },
      {
        q: 'The link between the Regions degrades and the replication lag passes 60 seconds. What happens?',
        a: 'With rds.global_db_rpo at 60, commits on the primary pause until the secondary catches up, so payments stop in a healthy Mumbai. The 30-second lag alarm gives warning; the runbook names who decides between keeping the guarantee and relaxing the parameter for the duration, and that decision is recorded.'
      },
      {
        q: 'How do you avoid charging a store twice when its payment was in flight during the failover?',
        a: 'Every collect request carries an idempotency key that the provider also sees; before retrying anything after the failover, kl-payments asks the provider for the status of that key and records the result. Conditional writes on kl-payment-keys stop a second request for the same key, in either Region.'
      }
    ]
  },
  {
    id: 'design-05',
    title: 'Migrating an on-premises Java and Oracle application to AWS',
    minutes: 45,
    brief: `KiranaLoop has agreed to run the warehouse and delivery system of its largest distributor, \`DS-HYD-0007\`, on AWS. The system, called **DepotFlow** here (fictional), was built and is maintained by an IT services company and runs in the distributor's server room in Hyderabad, whose lease ends in seven months. Its inventory:

- **Web application:** Java 8 and Spring on Apache Tomcat, three virtual machines behind a hardware load balancer, sticky sessions; 300 warehouse staff use it, and KiranaLoop calls its SOAP and REST interfaces.
- **Database:** Oracle Database 19c Enterprise Edition, 1.5 TB, about 380 PL/SQL packages, the partitioning option, a Data Guard standby in the same room, RMAN backups to tape.
- **Batch:** one VM with 40 cron jobs (shell, SQL*Plus and Java command-line tools) for stock reconciliation, invoice runs and bank files.
- **Scanner gateway:** a vendor's Windows application that talks to 120 handheld barcode scanners on the warehouse Wi-Fi; the vendor supports it only on site.
- **Delivery proofs:** 4 TB of scanned images on an NFS share, written by the web application.
- **Reports:** a self-hosted reporting server with 60 scheduled reports and 25 regular users.
- **Supplier ratings:** a separate small Java application on one VM; no logins in the last 120 days.
- **Staff sign-in:** the distributor's Active Directory, shared with its office systems.
- **Order sync:** DepotFlow polls KiranaLoop for new orders over SOAP every five minutes.

Choose one of the 7 Rs for every component, design the target on AWS, plan the waves and the cutover, and estimate the monthly run cost and the one-time migration cost.`,
    requirements: [
      'Out of the server room before its lease ends in seven months, with one planned outage of at most 4 hours for the main cutover',
      'No change to how warehouse staff and scanners work on the day after the move',
      'The Oracle Enterprise Edition licence is handled correctly',
      'Every component gets one of the 7 Rs with a reason; modernisation is planned, not mixed into the move',
      'A tested way back during the first two weeks after the cutover',
      'The monthly run cost on AWS and the one-time migration cost are known, with every assumption stated',
      'Describe only this fictional system; no real company\'s systems'
    ],
    model: [
      `### One decision per component
Decide per component, after discovery has shown what talks to what ({{lesson:m13-l6}}). Under a seven-month deadline, lean on the fast strategies and modernise once the system runs in AWS and its real usage can be measured.`,
      {
        type: 'table',
        caption: 'DepotFlow (fictional): the 7 Rs, one per component',
        head: ['Component', 'Strategy', 'Target', 'Wave', 'Why'],
        rows: [
          [
            'Supplier ratings',
            'Retire',
            'Export its schema and data to S3 Glacier Deep Archive, then switch it off',
            '1',
            'No logins for 120 days and almost no CPU: a zombie by AWS\'s own criteria. Moving it would only move the cost'
          ],
          [
            'Scanner gateway',
            'Retain',
            'Stays in the warehouse, reached over Site-to-Site VPN',
            '-',
            'It must sit on the warehouse Wi-Fi next to the scanners, and the vendor supports it only there'
          ],
          [
            'Active Directory',
            'Retain',
            'Stays; DepotFlow reaches it with LDAPS over the VPN',
            '-',
            'Shared with the office systems; an identity project can federate it later'
          ],
          [
            'Batch VM',
            '{{term:rehost}}',
            'One EC2 instance, copied with AWS Transform MGN',
            '2',
            '40 scripts with hard-coded paths are risky to rewrite under a deadline; move them unchanged and refactor job by job later'
          ],
          [
            'Web application',
            '{{term:replatform}}',
            'Containers on ECS Fargate (x86) behind an internal ALB with stickiness',
            '2',
            'The WAR runs unchanged in a Tomcat image; no operating system to patch, rolling deployments, scaling'
          ],
          [
            'Oracle 19c EE',
            '{{term:replatform}}',
            'Amazon RDS for Oracle, Enterprise Edition, Multi-AZ, bring your own licence',
            '2',
            'AWS runs backups, patching and the standby. License Included is Standard Edition 2 only, so EE and its partitioning option come with the existing licence'
          ],
          [
            'Delivery proofs (NFS)',
            '{{term:replatform}}',
            'An S3 bucket mounted over NFS with S3 Files',
            '1',
            'The application keeps writing to a mounted path, with no code change; the files land in S3, where lifecycle rules and other tools can use them'
          ],
          [
            'Reports',
            'Repurchase',
            'The SaaS reporting product the distributor already licenses',
            '3',
            'Rebuilding 60 reports on a server nobody wants to run is waste'
          ],
          [
            'Order sync over SOAP',
            '{{term:refactor}}',
            'An `OrderPlaced` consumer on `kl-orders-bus`',
            '4',
            'Five-minute polling becomes events in seconds, but only after the move, so the cutover changes as little as possible'
          ]
        ]
      },
      `Relocate does not appear: it moves a whole platform, such as a virtualised environment, without changing each server, and DepotFlow is a handful of VMs with different futures.

### The target`,
      {
        type: 'diagram',
        id: 'design-05-d1',
        title: 'DepotFlow (fictional) on AWS after wave 2',
        desc: 'The distributor\'s warehouse in Hyderabad keeps the scanner gateway, the Active Directory and the warehouse staff\'s devices; until the cutover it also holds the Oracle 19c source database. A Site-to-Site VPN links the warehouse to an AWS account in ap-south-1. There, an internal load balancer with stickiness sends staff and scanner-gateway traffic to the DepotFlow web application on ECS Fargate, which signs staff in against Active Directory over the VPN, reads and writes Amazon RDS for Oracle Enterprise Edition in isolated subnets, and writes delivery-proof images to an S3 Files mount backed by an S3 bucket. The batch server, rehosted to EC2 with AWS Transform MGN, runs the cron jobs against the same database. During the migration, AWS DMS reads the Oracle source over the VPN, with a full load and then change data capture, and applies the changes to RDS for Oracle until the cutover. In a later wave, a consumer on kl-orders-bus replaces the SOAP polling.',
        w: 6,
        h: 4,
        groups: [
          { label: 'Warehouse, Hyderabad', from: [0, 0], to: [0, 3], kind: 'onprem' },
          { label: 'AWS account · ap-south-1', from: [2, 0], to: [5, 3], kind: 'region' }
        ],
        nodes: [
          { id: 'scan', label: 'Scanner gateway', sub: 'retain', icon: 'server', at: [0, 0], tone: 'muted' },
          { id: 'staff', label: 'Warehouse staff', icon: 'users', at: [0, 1] },
          { id: 'ad', label: 'Active Directory', sub: 'retain', icon: 'building', at: [0, 2], tone: 'muted' },
          { id: 'ora', label: 'Oracle 19c', sub: 'source until cutover', icon: 'db', at: [0, 3], tone: 'muted' },
          { id: 'vpn', label: 'Site-to-Site VPN', icon: 'gateway', at: [1, 1] },
          { id: 'kl', label: 'kl-orders-bus', sub: 'refactor, wave 4', icon: 'bus', at: [2, 0], tone: 'muted' },
          { id: 'batch', label: 'Batch server', sub: 'EC2, rehost', icon: 'instance', at: [3, 0] },
          { id: 'alb', label: 'Internal ALB', sub: 'stickiness', icon: 'lb', at: [2, 1] },
          { id: 'app', label: 'DepotFlow web', sub: 'ECS Fargate, replatform', icon: 'container', at: [3, 1], tone: 'accent' },
          { id: 'rds', label: 'RDS for Oracle', sub: 'EE, BYOL, Multi-AZ', icon: 'db', at: [4, 1], tone: 'accent' },
          { id: 'bucket', label: 'Delivery proofs', sub: 'S3 bucket, 4 TB', icon: 'bucket', at: [2, 2] },
          { id: 'files', label: 'S3 Files mount', sub: 'NFS for the app', icon: 'disk', at: [3, 2] },
          { id: 'dms', label: 'AWS DMS', sub: 'full load, then CDC', icon: 'workflow', at: [4, 3], tone: 'muted' }
        ],
        edges: [
          { from: 'scan', to: 'vpn' },
          { from: 'staff', to: 'vpn' },
          { from: 'ad', to: 'vpn', dir: '<->', style: 'dashed', label: 'LDAPS' },
          { from: 'vpn', to: 'alb' },
          { from: 'alb', to: 'app' },
          { from: 'app', to: 'rds', label: 'JDBC' },
          { from: 'batch', to: 'rds', label: 'SQL*Plus' },
          { from: 'app', to: 'files', label: 'NFS' },
          { from: 'files', to: 'bucket', label: 'sync' },
          { from: 'ora', to: 'dms', label: 'changes, over the VPN', style: 'dashed' },
          { from: 'dms', to: 'rds', label: 'apply until cutover', style: 'dashed' },
          { from: 'kl', to: 'app', label: 'events later', style: 'dotted' }
        ]
      },
      `### Waves and the cutover
- **Wave 0 (month 1): foundations.** Accounts in the landing zone ({{lesson:m13-l3}}), the VPC with isolated subnets for the database, the VPN, AWS Transform for discovery and wave planning, a licence review with the distributor, and a DMS Schema Conversion assessment of the PL/SQL for the later refactor.
- **Wave 1 (months 2 and 3): pilot.** Retire supplier ratings. Copy the 4 TB of delivery proofs to S3 ahead of time and keep them in sync, so the cutover moves only the last changes. Build the test environment from code.
- **Wave 2 (months 4 and 5): the main cutover, together.** The web application, the batch server and the database move in one window, because they talk hundreds of times per request and must never be split across the VPN. DMS loads the database and then applies changes continuously; MGN replicates the batch server; the container image is tested against a copy of the data. On cutover night: freeze writes, let the last changes drain, switch the internal DNS names, run the smoke tests, open the doors.
- **Way back:** during two weeks of hypercare, a reverse DMS task keeps the on-premises database in step, so pointing the names back is possible if a serious problem appears.
- **Wave 3 (month 6):** move the reports to the SaaS product, then decommission the on-premises servers, so the distributor stops paying twice before the lease ends.
- **Wave 4 (after the move):** replace the SOAP polling with events, and decide on PL/SQL to Aurora PostgreSQL using the assessment report and measured usage.

### Risks to name
The Oracle licence counted under the vendor's rules for cloud vCPUs; the VPN's bandwidth and latency for LDAPS and the scanners; Java 8 libraries in a new container image; and the batch scripts' hidden dependencies on local paths. Each gets an owner and a test in wave 1.`
    ],
    cost: [
      '**Assumptions.** Three web tasks of 2 vCPU and 4 GB running all month, on x86 until the Java 8 libraries have been tested on Arm; an internal ALB averaging 2 LCUs; the batch server on one m7i.large with a 100 GB gp3 volume; 4 TB of delivery proofs in S3 Standard with 20 GB of active data on the S3 Files fast storage; one Site-to-Site VPN connection; 200 GB a month sent to the warehouse; four interface endpoints (ECR, logs, secrets) in two AZs instead of a NAT gateway; 20 GB of logs, 15 alarms, 3 secrets, one key. One-time: one MGN replication server (assumed t3.small) and its 100 GB staging volume for a month, inside the free replication hours; DMS Serverless at an average of 4 capacity units for 4 weeks; about 13.4 million PUT requests to copy the images. List prices in ap-south-1.',
      {
        type: 'table',
        caption: 'DepotFlow on AWS: monthly run cost and one-time migration cost',
        head: ['Line', 'Quantity', 'Cost'],
        rows: [
          [
            'Web application on Fargate',
            '3 tasks of 2 vCPU and 4 GB, 730 hours',
            '{{cost:2190 * (2 * fargate.vcpu.hour.x86 + 4 * fargate.gb.hour.x86)}}'
          ],
          ['Internal ALB', '730 hours, 2 LCUs', '{{cost:730 * (elb.alb.hour + 2 * elb.alb.lcu.hour)}}'],
          [
            'Batch server',
            'm7i.large On-Demand and 100 GB gp3',
            '{{cost:ec2.m7i.large.hour * 730 + ebs.gp3.gbmonth * 100}}'
          ],
          [
            'Delivery proofs',
            '4 TB in S3 Standard, 20 GB on S3 Files fast storage',
            '{{cost:s3.standard.gbmonth * 4000 + s3.files.gbmonth * 20}}'
          ],
          [
            'Site-to-Site VPN and data out',
            '730 hours, 200 GB',
            '{{cost:vpc.vpn.connection.hour * 730 + data.internet.out.gb * 200}}'
          ],
          ['Interface endpoints', '4 endpoints in 2 AZs', '{{cost:8 * 730 * vpc.endpoint.interface.hour}}'],
          [
            'Logs, alarms, secrets, key',
            '20 GB, 15, 3, 1',
            '{{cost:cloudwatch.logs.ingest.gb * 20 + cloudwatch.alarm.month * 15 + secrets.secret.month * 3 + kms.key.month}}'
          ],
          [
            '**Monthly run cost, without the database**',
            '',
            '**{{cost:2190 * (2 * fargate.vcpu.hour.x86 + 4 * fargate.gb.hour.x86) + 730 * (elb.alb.hour + 2 * elb.alb.lcu.hour) + ec2.m7i.large.hour * 730 + ebs.gp3.gbmonth * 100 + s3.standard.gbmonth * 4000 + s3.files.gbmonth * 20 + vpc.vpn.connection.hour * 730 + data.internet.out.gb * 200 + 8 * 730 * vpc.endpoint.interface.hour + cloudwatch.logs.ingest.gb * 20 + cloudwatch.alarm.month * 15 + secrets.secret.month * 3 + kms.key.month}}**'
          ],
          [
            'RDS for Oracle EE, Multi-AZ, BYOL',
            'instance class sized from the AWR reports',
            'Not in the course\'s price table: price it in the AWS Pricing Calculator; the licence stays on the distributor\'s Oracle contract'
          ],
          [
            '**One-time migration cost**',
            'MGN staging, DMS for 4 weeks, image copy requests',
            '**{{cost:ec2.t3.small.hour * 720 + ebs.gp3.gbmonth * 100 + dms.serverless.dcu.hour * 4 * 24 * 28 + s3.put.1k * 13400}}**'
          ]
        ]
      },
      '**Reading it.** Without the database, the target costs about {{cost:2190 * (2 * fargate.vcpu.hour.x86 + 4 * fargate.gb.hour.x86) + 730 * (elb.alb.hour + 2 * elb.alb.lcu.hour) + ec2.m7i.large.hour * 730 + ebs.gp3.gbmonth * 100 + s3.standard.gbmonth * 4000 + s3.files.gbmonth * 20 + vpc.vpn.connection.hour * 730 + data.internet.out.gb * 200 + 8 * 730 * vpc.endpoint.interface.hour + cloudwatch.logs.ingest.gb * 20 + cloudwatch.alarm.month * 15 + secrets.secret.month * 3 + kms.key.month}} a month, and the web tasks are the largest line; Savings Plans on Fargate or Graviton after a compatibility test are the first levers once usage is known ({{lesson:m05-l5}}). The database will be the largest line of all, and it is the reason the PL/SQL refactor deserves its assessment: Aurora PostgreSQL removes the Oracle licence entirely. The migration itself is cheap; running both worlds is not, which is why wave 3 decommissions the old servers promptly. AWS Transform MGN\'s own fee is zero for each source server\'s first {{fact:values.migration.mgnFreeHours}} hours of replication (90 days), then {{price:mgn.server.hour}}; the replication server and staging volume it creates are ordinary EC2 and EBS charges, which the one-time line includes.'
    ],
    followups: [
      {
        q: 'Why not refactor the PL/SQL to Aurora PostgreSQL during the migration and drop the Oracle licence at once?',
        a: 'Converting 380 packages is a project of its own, with its own testing, and mixing it into a move with a fixed deadline puts the deadline at risk. Move to RDS for Oracle first, run the DMS Schema Conversion assessment, and refactor with real usage data once the system is stable on AWS.'
      },
      {
        q: 'The VPN to the warehouse fails on day three. What stops working?',
        a: 'Warehouse staff and the scanner gateway cannot reach DepotFlow, and staff sign-in through Active Directory fails. A second VPN connection over another provider (or Direct Connect later) removes the single point of failure; that is why the network is in wave 0, not an afterthought.'
      },
      {
        q: 'How do you choose between rehosting and replatforming the web application?',
        a: 'Rehost is fastest and changes nothing, but it carries the old operating system and its patching into AWS. Replatforming into a Tomcat image is a small, testable change that removes the servers entirely. With a working WAR and a test environment in wave 1, the replatform is low risk; without them, rehost first and containerise later.'
      }
    ]
  }
]);

// ------------------------------------------------------------------ part 4: behavioural (STAR) prompts tied to the projects
COURSE.addBehavioural([
  {
    id: 'star-01',
    project: 'P1',
    prompt: 'Tell me about a time you prevented an outage, or caught a failure before users saw it.',
    guide: `**Draw on:** the Module 5 lab and the P1 acceptance test: a 5-minute load test at 50 requests a second during an instance refresh, with zero 5xx responses as the target ({{lesson:m05-l4}}).

- **Situation (2–3 sentences):** "In my portfolio project P1, a multi-AZ storefront on AWS that I built and load-tested, every release replaces the instances behind the load balancer. A careless rollout would have dropped store owners' requests."
- **Task:** your own goal, in one sentence: "I had to prove a new image could roll out with no failed requests."
- **Action (most of the time):** what you actually did and why. Ran the load test *during* the refresh instead of after it; read the target health and the activity history; changed a specific setting, such as the group's health check type (ELB, not EC2), the minimum healthy percentage or the deregistration delay; re-ran the test.
- **Result:** the numbers from your own runs: 5xx count before and after, p95 latency, how long the refresh took.
- **Lesson:** the check you now run before every rollout.

If your first refresh was already clean, the story is the test you added that would have caught a failure, and the fault you injected to prove it (the Module 5 checkpoint's blocked health check works well).

Say plainly that this is a portfolio project, not production at an employer. Prepare for "How did you know it would have failed?" and "What stops it happening again?"`,
    variant: 'Leadership Principles style (Insist on the Highest Standards): "Tell me about a time you would not accept \'it works\' as good enough, and what you did about it."'
  },
  {
    id: 'star-02',
    project: 'P1',
    prompt: 'Tell me about a time you reduced the cost of something you built or ran.',
    guide: `**Draw on:** the network design of P1 and Module 3: the private app tier reaches S3 through a free gateway endpoint instead of a NAT gateway, Systems Manager through interface endpoints, and no instance has a public IPv4 address ({{lesson:m03-l4}}, {{lesson:m03-l5}}).

- **Situation:** "My P1 storefront needed private instances that could still read from S3 and be managed without SSH. The usual answer is a NAT gateway per AZ."
- **Task:** keep the access working and know the cost per hour of the environment before building it.
- **Action:** priced both designs first (the cost estimator's NAT-versus-endpoints preset, then the Pricing Calculator); an idle zonal NAT gateway alone costs {{cost:vpc.nat.zonal.hour * 730}} a month before any traffic, plus its public address; chose gateway and interface endpoints; tagged everything and checked the real charges in Cost Explorer after the lab.
- **Result:** your own before-and-after cost per hour of the environment, and what you gave up: no general internet egress, so anything that needs a third-party API needs a deliberate exception.
- **Lesson:** price the design before building it, and keep a budget alert and the clean-up sweep running afterwards.

Use your measured numbers, not the estimate alone; interviewers ask how you know. Prepare for "What did the change cost in effort or risk?" and "How do you keep the saving from creeping back?"`,
    variant: 'Leadership Principles style (Frugality): "Tell me about a time you achieved a goal with fewer resources than you expected to need."'
  },
  {
    id: 'star-03',
    project: 'P2',
    prompt: 'Tell me about a time you disagreed with a design decision.',
    guide: `**Draw on:** a real design choice in P2 where a reasonable person would choose differently. Lesson 8.6 gives one: running \`kl-place-order\` on Fargate "because containers are cheaper" against keeping it on Lambda ({{lesson:m08-l6}}). Others: one DynamoDB table against RDS for orders ({{lesson:m07-l9}}), or an orchestrated saga against choreography ({{lesson:m09-l5}}).

A disagreement needs another person. If you built P2 alone, make it real: ask a colleague or a study partner to review your design and argue the other side (the design mock interview works), or use a disagreement from your current job about a design or a process, described without client names or internal systems.

- **Situation:** who proposed what, and why their view was reasonable. State it fairly.
- **Task:** what you were responsible for deciding or recommending.
- **Action:** the data you brought rather than opinion: request and GB-second arithmetic, a measured cold start, a cost table at the normal and Diwali rates; what you conceded; how the decision was recorded (an ADR).
- **Result:** the decision, its measured effect, and what you did afterwards, including committing fully if the decision went the other way.
- **Lesson:** how you argue a design now.

Prepare for "What would have changed your mind?"`,
    variant: 'Leadership Principles style (Have Backbone; Disagree and Commit): "Tell me about a time you challenged a decision, and what you did once it was made."'
  },
  {
    id: 'star-04',
    project: 'P2',
    prompt: 'Tell me about a mistake you made, and how you fixed it.',
    guide: `**Draw on:** your own lab notes from P2. Pick a mistake that really happened and cost something: duplicate processing because a queue's visibility timeout was shorter than six times the function timeout ({{lesson:m09-l1}}); an IAM policy with a wildcard that IAM Access Analyzer flagged; a resource left running overnight that the budget alert or the clean-up sweep caught ({{lesson:m01-l4}}).

- **Situation:** one or two sentences of context, then the mistake stated plainly in the first person: "I set …".
- **Task:** what you had to put right, and for whom.
- **Action:** how you noticed (the evidence: a receive count of 2, a finding, a bill line), how you fixed the immediate problem, and the change that stops it recurring: a unit test, a policy check, a default in your scripts.
- **Result:** the cost of the mistake and of the fix, in time or money, and proof that the guardrail works.
- **Lesson:** what you do differently now, in one sentence.

Choose a mistake small enough that it was clearly a learning step, but real enough to have had a consequence. Do not choose a disguised strength ("I work too hard"); interviewers stop listening. Prepare for "Who else did it affect, and what did you tell them?"`,
    variant: 'Leadership Principles style (Earn Trust): "Tell me about a time you were wrong and had to say so."'
  },
  {
    id: 'star-05',
    project: 'P3',
    prompt: 'Tell me about a time you had to learn something new quickly.',
    guide: `**Draw on:** the P3 milestone where everything built by hand became code: the AWS CDK in Java with unit tests and cdk-nag, deployed from GitHub Actions through OIDC ({{lesson:m11-l2}}, {{lesson:m11-l4}}). OpenTelemetry tracing in Module 12 works too.

- **Situation:** what was new to you and why it mattered: "I knew Java well but had never written infrastructure as code, and the capstone required every stack to be recreated from code."
- **Task:** the deadline or milestone you set, and what "done" meant (for example, a clean deploy of all stacks from the pipeline, and a destroy that leaves nothing billable).
- **Action:** how you learnt, specifically: the order you tackled concepts in, small experiments against AWS Emulator before the real account, writing tests first, reading \`cdk diff\` before every deploy, the one thing that confused you and how you resolved it.
- **Result:** your real numbers: stacks, tests, cdk-nag findings fixed or acknowledged with reasons, time from push to deployed.
- **Lesson:** your method for learning a new tool, which is what the interviewer is really buying.

Your teaching role helps here: if you explained the tool to someone else as you learnt it, say so. Prepare for "What would you do differently if you started again?"`,
    variant: 'Leadership Principles style (Learn and Be Curious): "Tell me about a time you taught yourself something outside your experience, and how you used it."'
  },
  {
    id: 'star-06',
    project: 'P3',
    prompt: 'Tell me about a time you delivered under a tight deadline.',
    guide: `**Draw on:** a P3 milestone with a hard limit. The DR drill in Module 13 is a good one: hourly-billed replicas in Hyderabad meant the whole drill, including clean-up, had to fit in one session, and the result had to be a measured RTO and RPO ({{lesson:m13-l2}}). A deadline from your current job works as well, described without client names.

- **Situation:** the deadline and why it was real: cost, credits, a dependency, a date someone else relied on.
- **Task:** what had to be delivered by then, and what "good enough" meant.
- **Action:** how you planned and cut scope: rehearsing against AWS Emulator first, scripting the steps, deciding in advance what to drop if time ran short, keeping the clean-up step protected whatever happened.
- **Result:** what you delivered on time, the numbers (the measured RTO and RPO, time used, cost), and what you deliberately left out.
- **Lesson:** how you plan time-boxed work now.

Interviewers listen for judgement under pressure, not heroics: say what you chose not to do, and why that was the right trade. Prepare for "What would you have done if you had missed it?"`,
    variant: 'Leadership Principles style (Deliver Results): "Tell me about a time you had to deliver something important with a deadline you could not move."'
  },
  {
    id: 'star-07',
    project: 'P3',
    prompt: 'Tell me about a time you had to make progress without clear requirements.',
    guide: `**Draw on:** the DR plan of P3. Nobody hands you the RPO and RTO; they are business decisions, set per component ({{lesson:m13-l2}}). The Well-Architected review of {{lesson:m13-l1}}, where you decide which risks matter most, works too.

- **Situation:** what was unclear: "The capstone asked for a tested DR plan, but no one had said how much data the business could lose, or for how long the storefront could be down."
- **Task:** turn the ambiguity into decisions you could test.
- **Action:** wrote down assumptions per component (orders, storefront, analytics) with the cost of each option from the DR planner; picked a strategy you could defend (pilot light with a self-healing storefront); recorded it in an ADR with the question you would ask a real product owner; then measured it in the drill.
- **Result:** the targets you set, the numbers you measured against them, and what you would revisit with real business input.
- **Lesson:** how you handle missing requirements now: propose, state the assumption, make it reversible, check it.

The strong version shows you did not wait to be told, and did not pretend to know either. Prepare for "What if the business had wanted a lower RPO?"`,
    variant: 'Leadership Principles style (Bias for Action): "Tell me about a time you made a decision without all the information you wanted."'
  },
  {
    id: 'star-08',
    project: 'P2',
    prompt: 'Tell me about a time you raised a security concern.',
    guide: `**Draw on:** a security decision in P2 where the quick option was unsafe. Good examples: a presigned PUT URL that would have accepted any file of any size for days, replaced by a presigned POST with a short lifetime, size and type limits and a per-store key prefix taken from the JWT ({{lesson:m06-l5}}); or the GitHub Actions deploy role, whose trust policy must check the \`sub\` claim for one repository and branch, or any repository could assume it ({{lesson:m02-l4}}).

- **Situation:** the risky default and who would be harmed: "a leaked URL would let anyone fill the invoice bucket", "any repository on GitHub could deploy to my account".
- **Task:** fix it without breaking the feature, and convince whoever needed convincing (a reviewer, a study partner, yourself under deadline pressure).
- **Action:** how you showed the risk with evidence (a test that uploads a 6 MB HTML file and is accepted; a policy check), the fix, and how you proved it (the same test now rejected; the policy simulator or a failed assume-role from another repository).
- **Result:** the risk closed, the effort it took, and anything you added to stop it returning: a cdk-nag rule, a test, a checklist item.
- **Lesson:** where you now look first for this kind of risk.

Prepare for "Was it worth the extra effort?" and "How did you get others to agree?"`,
    variant: 'Leadership Principles style (Ownership): "Tell me about a time you fixed a problem that was not strictly yours to fix."'
  },
  {
    id: 'star-09',
    project: 'P3',
    prompt: 'Tell me about a time the data told a different story from what people were saying.',
    guide: `**Draw on:** the Module 12 lab. With a 3-second delay injected into \`kl-mock-upi-payment\`, the API's own p99 latency stayed where it was, because the saga runs after the API has answered, while the alarm on the saga's p99 \`ExecutionTime\`, \`kl-order-confirm-p99\`, went to ALARM and the trace showed the slow span ({{lesson:m12-l1}}, {{lesson:m12-l3}}).

- **Situation:** the claim and the evidence that disagreed: "The API dashboard said orders were fast. Store owners would have said their confirmations were slow." In a work story this is often a team saying "it is the network" when the evidence points elsewhere.
- **Task:** find out which was true before anyone changed anything.
- **Action:** the signals you looked at, in order: which wait the user really feels (time to confirmation, not time to the 201 answer), percentiles rather than averages, the saga's \`ExecutionTime\`, one trace from \`kl-place-order\` through the saga, then the logs of the slow span; what each one ruled in or out.
- **Result:** the cause you found, your numbers (the p99 before and during the delay, how many minutes until the alarm fired), and the alarm or dashboard you changed so the wrong metric can no longer look green.
- **Lesson:** "I measure the wait the user feels, not the one that is easiest to measure, and I check one trace before I trust a summary."

Prepare for "What would you have done if the trace had shown nothing?"`,
    variant: 'Leadership Principles style (Dive Deep): "Tell me about a time a metric and what people were telling you disagreed, and how you found out which was right."'
  },
  {
    id: 'star-10',
    project: 'P2',
    prompt: 'Tell me about a time you designed something around a user\'s real conditions.',
    guide: `**Draw on:** the choices in P2 that exist because store owners order on patchy 4G: the client-generated \`Idempotency-Key\` so that a retry after a dropped connection never creates a second order ({{lesson:m08-l3}}), a status the app can poll while the payment completes, and uploads that go straight to S3 instead of through the API.

- **Situation:** the user and the condition: "A store owner in Pune taps 'Place order' on a weak signal; the request may arrive, the answer may not, and the app retries."
- **Task:** make the retry safe, so the store is charged and supplied exactly once.
- **Action:** what you built and how you tested it: the key generated on the phone and reused on every retry, the conditional write that claims it, the stored response returned for a repeat, and the test from P2's acceptance criteria where the same key returns the same order.
- **Result:** the test results (repeats returning the same order ID, the oversell test's exact 100 confirmed orders), and what it cost in latency or effort.
- **Lesson:** "I start from how the user's network and device really behave, then design the failure path first."

Prepare for "How did you know store owners would behave like that?" and answer honestly: it is a design assumption from the brief, which a real product would confirm with users.`,
    variant: 'Leadership Principles style (Customer Obsession): "Tell me about a time you worked backwards from a customer\'s situation to change a design."'
  }
]);
