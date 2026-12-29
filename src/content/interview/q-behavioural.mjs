// Interview bank · Behavioural and project stories (category `behavioural`)
// Must-include question 33 (A10). Model answers are STAR-shaped and honest (lesson 13.4):
// capstone and lab stories use the course's recorded numbers; stories from the learner's
// training role at TCS are marked as illustrations to replace with his own facts.
export default [
  {
    id: 'iq-behavioural-01',
    cat: 'behavioural',
    mustInclude: 33,
    q: 'Tell me about a production problem you diagnosed and what you changed afterwards.',
    answer: `I will tell one from my capstone, under a load test I designed, because it is the problem I can show you the evidence for.

Release 42 of my order-service doubled checkout p99, from 85 to 163 milliseconds at 230 checkouts a second, with no errors at all. I treated it as on-call for my own system: restore latency first, then find the cause and stop it returning.

I rolled back, since the timing pointed at the release and a rollback is reversible. Then I put both releases under the same open-model load and compared HikariCP's two timers. Usage, the time a request holds a connection, had gone from under a millisecond to 42; acquire, the time spent waiting for one, from nothing to 35. Little's law made it concrete: 230 a second times 42 milliseconds is 9.7 busy connections out of 10, so every burst queued. A thread dump taken while PaySetu was slow had ten threads inside the PaySetu client with the transaction interceptor below them, and twenty waiting for a connection. The diff showed one new annotation: \`@Transactional\` around the whole checkout, network call included.

The fix took the PaySetu call out of the transaction and protected the order with a \`PENDING\` status and an idempotency key instead; p99 returned to 85. What changed afterwards: an alert on acquire time, a review question about remote calls inside transactions, and a CI load test that fails the build if checkout p99 doubles.`,
    why: `This is the key SDE-2 behavioural question because it tests method, evidence and ownership at once. A 3 tells a clear STAR story. A 4 mitigates first, narrows down with named evidence, states the cause in one sentence and gives the "afterwards" real weight. Say honestly where it happened: a measured capstone problem told as one beats an invented outage, which collapses at the second follow-up.`,
    followUps: [
      {
        q: 'How did you know it was the release and not the traffic?',
        a: `The load was identical by design: the same open-model k6 script at 230 checkouts a second, against both releases, on the same machine. In production I would split p99 by version on one dashboard, with request rate and PaySetu's latency beside it, so neither traffic nor a slow provider can pass for a regression.`,
      },
      {
        q: 'Who would you involve if this happened on a live system?',
        a: `Someone to lead and decide, someone to update support and the status page, and the owner of the PaySetu integration. I would post updates on a fixed rhythm and keep the timeline as it happens, because the post-incident review is built from it.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Hiring-manager rounds in recent SDE-2 back-end reports routinely ask for a production issue you handled and what you changed afterwards',
    modules: ['m13', 'm12'],
  },
  {
    id: 'iq-behavioural-02',
    cat: 'behavioural',
    q: 'Tell me about yourself and what you are working on now.',
    answer: `I am a software engineer at TCS in a technical training role, with a B.Tech in computer science. My strengths are Java and SQL, including PL/SQL, and the training work has made me good at explaining technical ideas, because I do it every week for engineers meeting them for the first time.

Over the last few months I have brought my back-end skills up to Java 25 and Spring Boot 4 by building Rasoi Rush, a quick-commerce platform: a gateway and five services with PostgreSQL, Kafka and Valkey, an orchestrated saga with an outbox, OAuth2 resource servers and tracing across every hop. What I am proudest of is the evidence: zero oversells across ten runs of 200 concurrent reservations, no double charges in a 1,000-order chaos run, and a p99 regression I tracked down with pool metrics and a thread dump.

I am now looking for a back-end role at a product company, where I would own services in production, because building that platform showed me that running what I build is the part I enjoy most.`,
    why: `This is a 90-second pitch, and it sets the agenda: interviewers drill whatever you mention. A 3 walks through the CV in order. A 4 gives the role, two strengths, one project with two or three measured results and why this role, then stops. The trap is a five-minute biography, or a list of technologies with nothing the interviewer can ask about.`,
    followUps: [
      {
        q: 'Why should we believe a personal project reflects production skill?',
        a: `Because I ran it like one: every claim has a script that reproduces it, failures were injected on purpose, and the README records the machine and the rate beside each number. I am open about its limits too, such as single-node Kafka and a simulated PaySetu. I would be glad to walk you through the repository.`,
      },
      {
        q: 'What is your biggest gap for this role?',
        a: `Running services at real scale for real customers. I have practised the methods under load tests and chaos scripts, but I have not carried a pager for a busy production system. I would close the gap by joining the on-call rotation early, shadowing first, and learning the team's runbooks.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'The usual opener of screens and hiring-manager rounds, in India and in Europe',
    modules: ['m13'],
  },
  {
    id: 'iq-behavioural-03',
    cat: 'behavioural',
    q: 'Tell me about a time you took ownership of a problem from start to finish.',
    answer: `In my capstone I load-tested checkout with PaySetu's sandbox slowed down, and Ananya's ₹60 test order was charged ₹120. Nothing had crashed and no test had failed, so it would have been easy to call it a sandbox quirk. I treated it as a production bug I owned, and set myself the goal of making a repeat impossible rather than unlikely.

The trace explained the mechanism. The gateway, order-service and payment-service each retried a timed-out call twice, so one tap could become 27 calls to a provider that was already struggling. The client timeout was shorter than PaySetu's response time, so the first charge had succeeded while my service recorded a failure and tried again with nothing PaySetu could deduplicate.

I removed the retries from the gateway and order-service and kept one layer, next to PaySetu, with back-off and jitter. I made the collect call idempotent with a key created once per order, claimed in PostgreSQL before any work and passed on to PaySetu. Events moved to an outbox, and consumers now skip duplicates by event ID.

The result: one request makes at most three PaySetu calls, and my chaos script, with a relay crash, a duplicate delivery and a payment timeout, finished 1,000 orders with zero double charges. Since then, for every retry I add, I write down which layer owns it and which key makes it safe.`,
    why: `Ownership questions check whether you take responsibility beyond the obvious task and carry it to a lasting fix. A 3 describes fixing the bug. A 4 shows the decision to own it, the mechanism found with evidence, a fix that removes the whole class of failure, and a habit changed afterwards. The trap is a story in which "we" did everything, or in which the fix stops at the first symptom.`,
    followUps: [
      {
        q: 'Why keep the retry in payment-service rather than in order-service?',
        a: `Retry closest to the failing dependency, where you know most about it: payment-service sees PaySetu's status codes and holds the idempotency key it forwards. Retrying in order-service as well would multiply the calls again, and the gateway cannot know whether a \`POST\` is safe to repeat.`,
      },
      {
        q: 'What if PaySetu had not supported idempotency keys?',
        a: `I would make our side the guard: claim the key in our database before calling, never retry a collect whose outcome is unknown, and ask PaySetu's status API for that order before any new attempt. Daily reconciliation would then refund anything that still slipped through.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Ownership is the most frequently probed theme in hiring-manager and values rounds in recent reports',
    modules: ['m11', 'm13'],
  },
  {
    id: 'iq-behavioural-04',
    cat: 'behavioural',
    q: 'Tell me about a mistake you made and what you learnt from it.',
    answer: `The clearest mistake I can show you is in my capstone. I added an order-tracking endpoint that required a valid login, and I considered it secure, because requests without a token got \`401\`.

Before calling the feature done, I threat-modelled each endpoint against the OWASP API Security Top 10, and the first item caught me. I had checked who the caller was, but not whether the order belonged to them. Any logged-in customer could read Ananya's order, with her phone number and her Baner address, by changing the order number in the URL: broken object-level authorisation.

I wrote the failing test first: Rohan's token asking for Ananya's order. Then I moved the ownership check into the query itself, so the lookup filters by the caller's \`sub\`, and a stranger gets \`404\` rather than \`403\`, which would confirm that the order exists. Then I went through every endpoint that takes an ID and gave each one the same test.

The suite now has fifteen security tests, covering expired tokens, wrong audiences and object-level checks, and the build fails if an endpoint with an ID lacks its ownership test. What I learnt is that authentication was never the hard part. I now ask "who may read this?" before I write an endpoint, not after.`,
    why: `Failure questions test self-awareness: can you own a real mistake, explain why you made it, and show what changed? A 3 admits a mistake. A 4 picks one with real stakes, found through your own process, fixes the class of bug with tests and names the habit that changed. The trap is a disguised strength ("I work too hard") or a mistake that was really someone else's.`,
    followUps: [
      {
        q: 'Why `404` instead of `403` for someone else\'s order?',
        a: `A \`403\` confirms that the order exists, which leaks information: someone could walk through order numbers and learn which are real. A \`404\` gives the same answer for "does not exist" and "not yours", and filtering by owner inside the query makes both one code path.`,
      },
      {
        q: 'How do you stop the next developer from repeating it?',
        a: `Make the safe path the default: repository methods that always take the owner, a test template for every endpoint with an ID, and a review checklist item. A build that fails on a missing ownership test catches what reviews miss.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Asked in nearly every behavioural round in recent reports, often as "tell me about a failure"',
    modules: ['m08', 'm13'],
  },
  {
    id: 'iq-behavioural-05',
    cat: 'behavioural',
    q: 'Tell me about a conflict with a colleague and how you handled it.',
    answer: `In my training role at TCS, another trainer and I ran a Java batch for new joiners together, and we clashed over the hands-on labs. He wanted to hand out the complete solution at the start of each lab so nobody fell behind; I wanted trainees to write the code, because copying finished code did not build the skill the assessments tested. It became tense, because we were giving trainees different answers in the same week.

My task was to settle it without turning it into a contest in front of the batch. I asked him for thirty minutes away from the classroom and began by asking what worried him. His concern was fair: slower trainees were losing whole afternoons to set-up problems, not to Java.

So we split the problem. Set-up and boilerplate came ready-made, the core logic stayed for trainees to write, and the solution opened after a fixed time, with a short walkthrough. We tried it on the next two labs and compared how many trainees finished and how they did on the related assessment questions. Both looked better, so we kept it for the rest of the batch.

What I took away is to find the other person's real concern before defending my own position; here it turned an argument into a better lab design.

*The training-role details are an illustration: tell your own conflict, with your own facts.*`,
    why: `Conflict questions test whether you can disagree without damage: a private conversation, curiosity about the other side, a solution both people own, and a check that it worked. A 3 says "we discussed it and agreed". A 4 shows what the other person cared about and how that changed the outcome. The trap is a story in which you were right all along and the colleague gave in.`,
    followUps: [
      {
        q: 'What if he had refused to compromise?',
        a: `I would have agreed a way to decide instead of arguing further: run both approaches for one lab, compare finishing rates and assessment results, and take the data to our lead together. Escalating with evidence and a joint proposal is fine; escalating as a complaint is not.`,
      },
      {
        q: 'How do you handle a disagreement with your manager rather than a peer?',
        a: `The same way, with more care about timing: raise it privately and early, state the risk and the evidence, offer an alternative, and accept the decision once it is made with the risk understood. If I disagree and commit, I say so, then commit properly.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Conflict with a co-worker is one of the most common behavioural questions in public question banks and recent reports',
    modules: ['m13'],
  },
  {
    id: 'iq-behavioural-06',
    cat: 'behavioural',
    q: 'Tell me about a time you disagreed with a technical decision. How was it resolved?',
    answer: `While preparing a Spring Boot module for a training batch at TCS, I disagreed with how its sample project tested the database. Its integration tests ran on in-memory H2 because that was fast and needed no set-up, and the module's owner wanted to keep it that way for trainees.

I thought it taught a habit that breaks in real projects, but my opinion was not going to change a working plan, so I built evidence. I took two pieces of the sample application that depended on PostgreSQL. A query with a \`jsonb\` operator would not even run on H2, and a test of the row-locking code passed on H2 without exercising PostgreSQL's locking at all. I showed both in a ten-minute demonstration, then the same tests running against real PostgreSQL with Testcontainers, including their start-up cost, which was the owner's real concern.

We settled on Testcontainers for repository tests, with one shared container per test run, and fast unit tests with no database at all. The owner made the final call; my part was to make the trade-off visible.

What I learnt: bring a small, reproducible demonstration and the cost of your own proposal, not only the flaws of the current plan.

*The training-role details are an illustration: tell your own disagreement, with your own facts.*`,
    why: `This checks whether you influence through evidence while respecting the person who decides. A 3 explains why you were right. A 4 builds a small, reproducible demonstration, addresses the other side's real cost, and accepts a decision made with the trade-off in view. The trap is "I was right and they eventually agreed", with no data and no cost on your side.`,
    followUps: [
      {
        q: 'What if the evidence had gone against you?',
        a: `Then I would have changed my mind and said so. The demonstration was there to make the trade-off visible, not to win. If H2 had been faithful enough for those tests, keeping the faster set-up would have been the right call for trainees.`,
      },
      {
        q: 'How do you disagree in writing, for example in a design review?',
        a: `Briefly and specifically: the risk, the evidence, the alternative and its cost, in one comment or a short document, ending with a question rather than a verdict. Then I offer to talk it through, because written threads harden positions faster than conversations do.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Behavioural',
    freq: 'Often',
    freqNote: 'Disagreeing with a teammate or manager on a technical choice is a regular behavioural prompt in recent reports',
    modules: ['m09', 'm13'],
  },
  {
    id: 'iq-behavioural-07',
    cat: 'behavioural',
    q: 'Tell me about a time you changed how other people worked, or helped someone grow.',
    answer: `In my training role at TCS I noticed that trainees' code reviews kept ending with the same comments: methods doing three things, swallowed exceptions, and tests that asserted nothing. Every batch made the same mistakes, and every trainer explained them again from scratch.

I had no authority over the other trainers' sessions, so I started with my own batch. I wrote a one-page review checklist with a short example of each problem and its fix, and changed my labs so trainees reviewed each other's code against the checklist before I saw it. For the two trainees who struggled most, I ran short sessions in which they reviewed my deliberately flawed code, which made criticism feel safe.

By the end of the batch those repeated comments had become rare in my reviews, and two trainees were giving useful reviews to others. I showed the checklist and some before-and-after reviews in our weekly trainers' meeting; two colleagues adopted it for their next batches, and it is now a shared document that anyone can improve.

What I learnt is that influence without authority works when you show a result in your own work first and make it easy for others to copy.

*The training-role details are an illustration: tell your own example, with your own facts.*`,
    why: `Influence and mentoring questions check whether you improve how a group works, not only your own output, and whether you can do it without authority. A 3 says "I helped a junior". A 4 shows the pattern you noticed, a small experiment in your own area, evidence that it worked, and adoption by others. The trap is a story about telling people what to do.`,
    followUps: [
      {
        q: 'How do you mentor someone who is struggling?',
        a: `First I find out exactly where they are stuck, often by doing a small task together. Then I give them problems one step above their level with quick feedback, let them drive the keyboard, ask questions instead of correcting at once, and agree a visible goal so we both know when they are ready.`,
      },
      {
        q: 'How would you bring that habit to a product team?',
        a: `The same way: notice a repeated review comment or incident cause, fix it in my own work, measure the effect, then propose it to the team with a draft, such as a pull-request template question or a lint rule. A check that runs in CI is the most lasting form of influence.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Often',
    freqNote: 'Influence without authority and mentoring are common prompts for SDE-2 and senior levels in recent reports',
    modules: ['m13', 'm09'],
  },
  {
    id: 'iq-behavioural-08',
    cat: 'behavioural',
    q: 'Tell me about something you had to learn quickly. How did you go about it?',
    answer: `Kafka was new to me when I reached the event-driven part of my capstone, and the goal was specific: order-service publishes \`OrderPlaced\`, a two-minute consumer outage must lose nothing, and one bad message must not block the topic. I know SQL and transactions well, but delivery guarantees on a log were a different model.

I learnt it by making it fail. First I wrote the acceptance test: stop the consumer for two minutes, publish orders, restart, count. Then I read the Spring for Apache Kafka reference only for what that test needed: acknowledgement modes, the error handler and dead-letter topics. Each concept got a small experiment. Halting the JVM right after the database commit showed me at-least-once delivery, because the record came back after the restart. A truncated JSON record showed me a poison pill: without an \`ErrorHandlingDeserializer\`, the consumer logged errors in a tight loop while the dead-letter topic stayed empty.

The result was a consumer with retries, a dead-letter topic and idempotent processing by event ID, and a test proving that nothing was lost or duplicated across the outage. The habit I kept is the method: write the test that defines "done", read the documentation for what that test needs, and turn every claim I am unsure about into a small run.`,
    why: `Learning questions check how you learn, because the technology will keep changing. A 3 lists courses and documentation. A 4 shows a method: a concrete goal, experiments that test your understanding, primary sources, and a result someone else can verify. The trap is "I watched tutorials", or claiming to have mastered something in a week.`,
    followUps: [
      {
        q: 'How do you keep up with Java and Spring releases?',
        a: `I read the release notes of what I use, the JDK and Spring Boot, when a version lands, and try the changes that affect my code in a small project. Migration guides and JEPs are more reliable than summaries, and a short run settles anything I am unsure about.`,
      },
      {
        q: 'What would you do in your first week in an unfamiliar codebase?',
        a: `Run it locally, read the README and the decision records, follow one request from the API to the database with a debugger or a trace, and pick a small bug or missing test to fix. Shipping something small in the first week builds context faster than reading alone.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Often',
    freqNote: 'Learning something new quickly is a standard behavioural theme, asked more of candidates changing domain or company type',
    modules: ['m10', 'm13'],
  },
  {
    id: 'iq-behavioural-09',
    cat: 'behavioural',
    q: 'Tell me about a time you had to deliver under a tight deadline. What did you cut, and what did you refuse to cut?',
    answer: `In my training role at TCS, a project team asked for its new joiners to be ready for Spring Boot work in two weeks instead of the usual four, because their project start had moved forward. My task was a programme that made them productive by that date, not one that covered everything.

I started from the end. I asked the team's lead which tasks the joiners would do in their first month and turned that into a skills list. Anything not on the list was a candidate to cut, so the theory-heavy sessions and two optional topics moved to self-study material. What I refused to cut was hands-on practice and testing: every day kept a lab, and every lab ended with tests the joiners wrote themselves, because the lead's main complaint about earlier joiners was untested code.

I also told the lead early what the shorter plan would not give them: depth in the topics we moved to self-study.

The batch finished on the date, and in the final exercise each joiner built and tested a small REST service end to end. The lead asked for the same plan for the next intake. I learnt to negotiate scope by asking what "done" means to the people who receive the work.

*The training-role details are an illustration: tell your own deadline story, with your own facts.*`,
    why: `Deadline questions test prioritisation and honesty about trade-offs. A 3 says "I worked late and delivered". A 4 defines "done" with the people who receive the work, cuts scope on purpose, protects quality where it matters and tells stakeholders early what will not be delivered. The trap is heroics instead of planning, or quality quietly dropped.`,
    followUps: [
      {
        q: 'What if the deadline had still been impossible after cutting scope?',
        a: `I would say so as early as possible, with the options and what each costs: a later date, less scope, or more people. Bad news early lets the other side plan; a missed deadline discovered on the day leaves them no choices.`,
      },
      {
        q: 'Would you skip tests to meet a deadline in a product team?',
        a: `Not on the risky parts: money, stock, security and anything hard to roll back keep their tests. For a low-risk change behind a feature flag that is easy to reverse, I might ship with fewer tests and add them straight after, saying so in the pull request.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Behavioural',
    freq: 'Often',
    freqNote: 'Tight deadlines and trade-offs under time pressure are a common behavioural prompt in public question banks',
    modules: ['m13'],
  },
  {
    id: 'iq-behavioural-10',
    cat: 'behavioural',
    q: 'Why do you want to move from a services company to a product company?',
    answer: `I want to own something over time and see its results. In my training role at TCS I have learnt a lot about explaining technology and about how teams adopt it, and I value that. What I have not had is responsibility for a system in production: deciding how it is built, watching it under real traffic, being on call for it and improving it release after release.

My capstone gave me a taste of that loop. The parts I enjoyed most were not writing the services but measuring them: finding out why p99 doubled, proving that stock never oversells, breaking the payment flow on purpose and making it consistent again. A product company works that way every day, and the people who make the decisions live with them.

There is a practical side too. Product teams expect engineers to understand the whole path of a request, from the API to the database and back, including how it fails. That is the depth I have been building, and I want to use it where it matters to a business every day.`,
    why: `The interviewer is checking motivation and fit, and listening for negativity about your current employer. A 3 gives a sincere general reason. A 4 ties it to specific work you have done and enjoyed, such as owning and measuring a system, and to what product companies expect of engineers. The trap is naming salary as the main reason, or criticising services work.`,
    followUps: [
      {
        q: 'Will you not miss teaching?',
        a: `Some, and I would like to keep it in a different form: product teams need people who explain designs, write good onboarding documents and help new joiners. I see it as a strength I bring with me, used inside a team rather than as my whole job.`,
      },
      {
        q: 'Why us in particular?',
        a: `I make this specific to each company. For a commerce or payments company, the problems I chose to model, stock under concurrency and payments that answer late, are its daily work, and I name one public talk or engineering post of theirs that I read and what I took from it.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Very common for candidates moving from IT services to product companies in recent Indian interview reports',
    modules: ['m13'],
  },
  {
    id: 'iq-behavioural-11',
    cat: 'behavioural',
    q: 'Do you have any questions for us?',
    answer: `Yes, a few, and I pick two or three depending on what we have already covered.

For an engineer on the team: "Walk me through what happens between merging a change and it reaching production." The answer tells me about review, tests, CI and how releases are made safe. "What did your last post-incident review make you change?" A team that can name a concrete change usually learns from its incidents. "Does the team that builds a service also run it?" That tells me what on-call and ownership will mean for me. "Which part of the system worries you most at peak traffic?" Engineers answer that one honestly, and it shows me the hard problems I would work on.

For the hiring manager: "What does a strong first six months look like in this role, and what usually gets in the way?" "How do you decide between paying down technical debt and building features?" "How is performance assessed, and who gives the feedback?"

I listen to the answers properly, and sometimes ask one follow-up, because they tell me about the team as much as my answers tell them about me. Salary, notice period and relocation I keep for the recruiter.`,
    why: `Your questions are scored too: they show preparation, judgement and what you care about. A 3 asks about the tech stack. A 4 asks how the team builds, ships, runs and grows its services, and listens to the answers. The trap is "No, everything is clear", or questions the careers page already answers.`,
    followUps: [
      {
        q: 'When should you ask about salary?',
        a: `With the recruiter, usually early, to make sure the ranges overlap, and again at the offer stage. In technical and hiring-manager rounds I keep the time for the work itself unless the interviewer raises pay.`,
      },
      {
        q: 'What if an answer worries you, for example a painful on-call?',
        a: `I ask one follow-up to understand it, such as what they are doing about it, without arguing, and weigh it later with everything else. A team that is honest about a problem and has a plan is often better than one that claims to have none.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Behavioural',
    freq: 'Very often',
    freqNote: 'Ends almost every interview round; recent reports treat good questions as a sign of preparation',
    modules: ['m13'],
  },
  {
    id: 'iq-behavioural-12',
    cat: 'behavioural',
    q: 'Tell me about a technical decision in your project that you would defend, and one you would change.',
    answer: `The decision I would defend is start-up time. Rasoi Rush's evening peaks mean adding pods quickly, so I measured four options on the same service: the plain JAR reached its first successful response in 2.22 seconds, a CDS archive in 1.47, the JDK 25 AOT cache in 1.06, and the AOT cache with Spring AOT in 0.89. A GraalVM native image started in under a tenth of a second, but it needs reachability metadata for every reflective library, gives up the JIT's peak throughput on pods that run all day, and takes minutes to build. I chose the AOT cache with Spring AOT, recorded the trade-off in an ADR, and named the trigger that would change it: a workload that must scale to zero.

The decision I would change is the number of services. I split Rasoi Rush into five because I was learning distribution, and it taught me what distribution costs: five pipelines, tracing to follow one order, contract tests between services, and an outbox and a saga for consistency that one database would give me for free. For one team of eight on one product, I would start with a modular monolith on Spring Modulith, verify its boundaries in every build, and extract a service only for a concrete reason, such as catalogue's read load at the IPL final or isolating PaySetu.

Being able to say both is the point: every decision has a cost, and I know mine.`,
    why: `This checks whether your decisions were deliberate: the options, the criteria, the choice, its cost and what would change it. A 3 defends a choice by its benefits. A 4 quotes measurements, admits the cost, names the trigger for changing course, and is honest about a decision made for learning rather than need. The trap is defending every choice as obviously right, which sounds unexamined.`,
    followUps: [
      {
        q: 'Why not native images everywhere, if they start fastest?',
        a: `Start-up is only one number. Native images need reachability metadata for every reflective library and fail at run time when some is missing, builds take minutes, and long-running pods lose the JIT's peak throughput. The AOT cache gave most of the start-up gain without that risk.`,
      },
      {
        q: 'If you started again, what would your first ADR say?',
        a: `"Modular monolith first": one deployable with Spring Modulith modules, each owning its schema, events between modules, and \`ApplicationModules.verify()\` in the build. It would list the extraction triggers in advance, so that splitting later is a planned decision, not a reaction.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'Project deep dives in recent SDE-2 reports usually include "why did you choose this?" and "what would you do differently?"',
    modules: ['m11', 'm12', 'm13'],
  },
];
