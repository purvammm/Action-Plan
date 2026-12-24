// Lesson 1.1 · The practice method and why it works. A method lesson (not a pattern lesson):
// the problem-solving stages, the six questions, the time ladder and hint levels, retries,
// insight cards, the defect log, the research behind them and the integrity rule.
const STAGES = [
  ["1  Reinterpret the prompt", "Q1 the contract · Q2 constraints and target", "Q3 one example solved by hand", true],
  ["2  Look for related problems", "insight cards and statement cues", "from problems you already know", false],
  ["3  Search for an approach", "Q4 the brute force and its cost", "Q5 the bottleneck", true],
  ["4  Evaluate the approach", "Q6 the invariant and the input", "that would break it", true],
  ["5  Implement", "code from the invariant,", "one subgoal at a time", false],
  ["6  Evaluate the implementation", "tests chosen before running,", "then the harness", false]
];
const LADDER = [
  [0, "0", "start: the six questions, then work on your own"],
  [20, "20", "hint 1: a direction"],
  [28, "28", "hint 2: the key invariant or state"],
  [33, "33", "the key idea, enough to code from"],
  [40, "40", "the full solution; weekday attempts stop here"],
  [60, "60", "hard cap: weekend attempts stop here"]
];

export default {
  id: "m01-l1",
  minutes: 60,
  label: "Core",
  prereqs: [],

  simple: `<p>Solving a coding problem is a process with stages you can name: understand the problem, connect it to problems you know, find an approach, check it, write it, test it. This course asks you six questions before you code, gives hints on a fixed clock, and brings each problem back days later for a retry from a blank editor. It works this way because understanding a solution while you read it is not the same as being able to produce it on your own.</p>`,

  analogy: {
    text: `<p>Think of a batter in the nets rather than in front of the highlights. Watching a great cover drive ten times makes the shot look familiar, but only facing balls builds it. In the nets a coach waits before saying anything (the time ladder), notes how you got out each time (the defect log), and has the same bowler come back next week to see whether the fix held (the retry).</p>`,
    limit: `<p>A bowler can send down the same ball again at once, but a coding retry teaches most after a gap of days, when you have partly forgotten the solution and producing it again takes real effort.</p>`
  },

  how: `<p><b>The stages of solving a problem.</b> Loksa and colleagues (2016) describe six stages that programmers go through when they solve a problem. This course names them, because "I am stuck" is not something you can act on, while "I cannot find an approach that beats the brute force" is.</p>
<ol>
<li><b>Reinterpret the prompt:</b> say in your own words what goes in, what comes out and what counts as a valid answer, and check it on an example you solve by hand.</li>
<li><b>Look for related problems:</b> ask which problems you have met with the same cue in the statement or the constraints. Your insight cards are the index for this stage.</li>
<li><b>Search for an approach:</b> start from the brute force, find the work it repeats, and look for a way not to repeat it.</li>
<li><b>Evaluate the approach:</b> before coding, check it against the target complexity and try to break it with one input.</li>
<li><b>Implement:</b> write the code from the invariant (the statement that stays true after every step of the loop), one subgoal at a time.</li>
<li><b>Evaluate the implementation:</b> run tests you chose before running, find the first wrong state of any failure, and fix it.</li>
</ol>
<p>The stages are not a one-way street. A failing test can send you back to stage 1 because you misread the contract. What matters is knowing which stage you are in.</p>
<p><b>The six questions, stage by stage.</b> Every problem page has a box for each question, labelled with its stage, and your answers are saved with the attempt.</p>
<table>
<thead><tr><th>Stage</th><th>Question to answer before you code</th></tr></thead>
<tbody>
<tr><td>Reinterpret the prompt</td><td>1. The contract: what goes in, what comes out, what counts as valid? Which clarifying questions would you ask?</td></tr>
<tr><td>Reinterpret the prompt</td><td>2. The constraints and the target complexity: copy the bounds. What complexity do they allow? Do values need <code>long</code>?</td></tr>
<tr><td>Reinterpret the prompt</td><td>3. One example by hand: solve it and write the expected output. Your hand method is often the algorithm.</td></tr>
<tr><td>Search for an approach</td><td>4. The brute force and its cost in time and space.</td></tr>
<tr><td>Search for an approach</td><td>5. The bottleneck: which repeated work does the brute force do, and what would remove it?</td></tr>
<tr><td>Evaluate the approach</td><td>6. The invariant, and the input that would break your technique.</td></tr>
</tbody>
</table>
<p>Stage 2 has no question of its own: you do it with your insight cards and the pattern cues. Stages 5 and 6 come after the questions: you implement from the invariant of question 6 and test with cases you picked before running (lesson 1.3).</p>
<p><b>The time ladder and the hint levels.</b> An attempt runs on a clock. For the first 20 minutes you work alone. Then the hints unlock one level at a time: hint 1 at minute 20 gives a direction, hint 2 at 28 names the key invariant or state, the key idea at 33 is enough to code from, and the full solution unlocks at 40. On weekdays the attempt ends at 40 minutes; on weekends you may keep going without the solution until the hard cap at 60. Each time a hint unlocks, the page asks "Which stage am I stuck in?" and logs your answer. A hint never appears early unless you ask for it, and asking is logged as that hint level, so the record stays honest.</p>
<p>Why wait at all? Answers you produce yourself, even wrong ones, are remembered better than answers you read: a review of 86 studies found an average benefit of about 0.4 standard deviations for generating over reading (<a href="https://doi.org/10.3758/BF03193441">Bertsch et al., 2007</a>; most of those studies used word lists, not code). Why not wait longer? After a while a stuck attempt stops producing new ideas, and the ladder caps what it can cost you.</p>
<p><b>After you read a solution.</b> Read it one step at a time, then close it. Explain the idea aloud in your own words, write the code from memory in a blank editor, run the harness, and fill in the debrief, where the attempt is logged as "read the solution". This is the solution protocol, and it turns reading into one more act of recall.</p>
<p><b>Retries from a blank editor.</b> A retry starts from the statement alone: no old code, no notes. An <i>idea retry</i> takes about 3 minutes in the review block at the start of a session: state the pattern, the invariant (or the DP state) and the complexity, then compare with your insight card. A <i>code retry</i> takes 12–15 minutes in the Saturday retry-and-repair session: a blank editor, then the harness. The schedule depends on how the attempt went:</p>
<table>
<thead><tr><th>Outcome</th><th>Idea retries</th><th>Code retries</th></tr></thead>
<tbody>
<tr><td>Clean solve (no hints, within time)</td><td>+14 days</td><td>none</td></tr>
<tr><td>Solved with hints</td><td>+3 days</td><td>+14 days</td></tr>
<tr><td>Read the solution, or failed</td><td>+1 and +3 days</td><td>+7 and +30 days</td></tr>
</tbody>
</table>
<p>A failed retry restarts that problem's schedule as "failed". A problem is mastered when the last retry in its schedule passes without hints. The 90-day guide used fixed gaps of +1, +3, +7 and +14 days; here the gaps follow the outcome, so the problems you struggled with come back most often. Only independent attempts schedule retries: the guided first problem of a lesson gets a single idea retry at +3 days.</p>
<p><b>Insight cards.</b> After each attempt you write one card with four fields: the <i>trigger</i> (the words in the statement or the constraint that should have pointed to the technique), the <i>technique</i>, the <i>invariant</i>, and the <i>trap</i> (the bug you made or nearly made). Cards join your review deck, and stage 2 becomes a search through them.</p>
<p><b>The defect log.</b> Every miss gets one category from a fixed list of 18, for example "contract misread", "off-by-one or loop bound", "update order", "edge case missed", "overflow" and "complexity too high". "Careless" is not a category: name what broke. The <a href="#/log">Log screen</a> sorts your categories by count, and your most common one chooses your tracing drills and find-the-bug items.</p>
<p><b>Why rereading and solution videos feel productive.</b> <i>Recognition</i> is knowing an answer when you see it; <i>recall</i> is producing it with nothing in front of you. Reading a solution, or watching someone explain one, trains recognition, and it feels like learning because each step makes sense as it goes by. An interview tests recall, plus the ability to adapt what you recall. The evidence:</p>
<ul>
<li>Roediger and Karpicke (2006) had 120 students study two short prose passages. Each student then reread one passage and took a recall test on the other, writing down everything they remembered, with no feedback. Five minutes later the reread passage was recalled better (81% against 75%). Two days later the tested passage was ahead (68% against 54%), and a week later still ahead (56% against 42%). In a second experiment, students who only reread a passage were the most confident that they would remember it, and after a week they recalled the least: 40%, against 61% for students who read it once and then took three recall tests.</li>
<li>Dunlosky and colleagues (2013) reviewed ten study techniques. They rated two of high utility, practice testing and distributed practice (spreading study over time), and five of low utility, rereading among them, mainly because rereading lost in direct comparisons with practice testing and other techniques.</li>
<li><a href="https://doi.org/10.3758/s13423-013-0442-z">Carpenter and colleagues (2013)</a> showed students a short video of an instructor explaining a science concept, either fluently or haltingly. The fluent video made students believe they had learned more; it did not make them learn more.</li>
</ul>
<p>None of these studies tested coding-solution videos. The conclusion we draw from them is an inference: a solution video is rereading with a fluent narrator, so expect it to raise your confidence more than it raises what you can write from a blank editor. That is why this course tests you before it shows you, and spaces the tests out.</p>
<p><b>The integrity rule.</b> No AI assistants, no solution sites and no other outside help during practice attempts, online-assessment (OA) simulations and mocks. The one exception is the explicit AI-enabled round in M28, which simulates interview formats that allow an assistant. The reason is measurement: your log, your retries and your readiness score only mean something if they record what you can do alone. In a real OA or interview, unapproved tools, AI assistants included, can disqualify a candidate. If you look something up, log it as a hint level so the record stays true.</p>`,

  diagrams: [
    {
      id: "stages", title: "The six stages, and where the six questions sit",
      alt: "Six boxes in a column, joined by downward arrows: 1 Reinterpret the prompt, with questions 1 (the contract), 2 (constraints and target complexity) and 3 (one example solved by hand); 2 Look for related problems, done with insight cards and statement cues; 3 Search for an approach, with questions 4 (the brute force and its cost) and 5 (the bottleneck); 4 Evaluate the approach, with question 6 (the invariant and the input that would break it); 5 Implement, writing code from the invariant one subgoal at a time; 6 Evaluate the implementation, with tests chosen before running and then the harness. A dashed arrow runs from stage 6 back to stage 1, because a failing test can send you back to any earlier stage. The stages that hold one of the six questions are highlighted.",
      svg: `<svg viewBox="0 0 640 340" xmlns="http://www.w3.org/2000/svg">
${STAGES.map(([name, q1, q2, hl], i) => {
  const y = 12 + i * 54;
  return `<rect class="${hl ? "c-hl" : "c-box"}" x="30" y="${y}" width="266" height="42" rx="8"/><text class="t t-b" x="44" y="${y + 26}">${name}</text><text class="t-s" x="312" y="${y + 17}">${q1}</text><text class="t-s" x="312" y="${y + 34}">${q2}</text>${i < 5 ? `<path class="ar" d="M 163 ${y + 44} L 163 ${y + 52}"/>` : ""}`;
}).join("")}
<path class="ar-muted ln-dash" d="M 30 303 L 14 303 L 14 33 L 28 33"/>
</svg>`
    },
    {
      id: "time-ladder", title: "The time ladder for one attempt",
      alt: "A vertical time line from 0 to 60 minutes. From 0 to 20 minutes you work alone after answering the six questions. At 20 minutes hint 1 unlocks (a direction), at 28 hint 2 (the key invariant or state), at 33 the key idea (enough to code from), and at 40 the full solution, where weekday attempts stop. Weekend attempts may continue without the solution until the hard cap at 60 minutes. At every unlock the page asks which stage you are stuck in.",
      svg: `<svg viewBox="0 0 640 290" xmlns="http://www.w3.org/2000/svg">
<rect class="c-mute" x="62" y="24" width="16" height="80" rx="4"/>
<rect class="c-hl" x="62" y="104" width="16" height="80" rx="4"/>
<rect class="c-alt" x="62" y="184" width="16" height="80" rx="4"/>
${LADDER.map(([m, label, text]) => {
  const y = 24 + m * 4;
  return `<path class="ln" d="M 54 ${y} L 86 ${y}"/><text class="t-s" x="46" y="${y + 4}" text-anchor="end">${label}</text><text class="t" x="100" y="${y + 5}">${text}</text>`;
}).join("")}
<text class="t-s" x="100" y="70">on your own: no hints, no searching</text>
<text class="t-s" x="100" y="230">weekends only: keep going without the solution</text>
<text class="t-s" x="46" y="284" text-anchor="end">min</text>
</svg>`
    }
  ],

  example: {
    title: "One attempt through the six questions: the longest rising stretch",
    tabs: [
      { label: "RisingStretch.java", file: "practice/examples/m01-l1/RisingStretch.java",
        output: "counts      = [120, 135, 150, 150, 160, 180, 195, 175]\nbrute force = 4\none pass    = 4\nwith >=     = 7  (wrong: 150 to 150 is not a rise)\nedge [] -> brute 0, one pass 0\nedge [90] -> brute 1, one pass 1\nedge [50, 50] -> brute 1, one pass 1\nn = 2000 rising counts: answer 2000 and 2000\n  brute force comparisons: 1999000\n  one pass comparisons:    1999\n" }
    ],
    note: `<p>Run it with <code>java --source 21 RisingStretch.java</code>. The comments follow the six questions in order. <b>Q1, the contract:</b> consecutive stations only, "rising" means strictly higher, a single station counts as a stretch of length 1, and no stations give 0. <b>Q2, the constraints:</b> with up to 10<sup>5</sup> stations, the brute force's n(n − 1)/2 comparisons on an all-rising run would be about 5 × 10<sup>9</sup>, so the target is O(n). <b>Q3, the example by hand:</b> 150, 160, 180, 195 gives 4, worked out before any code. <b>Q4 and Q5:</b> the brute force restarts from every station, so a start inside a rising stretch re-checks pairs that an earlier start already checked; the last lines of the output count that waste: 1 999 000 comparisons against 1 999. <b>Q6, the invariant:</b> after index i, <code>run</code> is the length of the rising stretch that ends at i. The input that breaks a careless version is the equal pair 150, 150, which <code>&gt;=</code> counts as a rise.</p>
<p>The insight card for this attempt: <i>trigger</i> "the longest run of consecutive elements, where each element only has to be compared with the one before it"; <i>technique</i> "one pass that keeps the length of the run ending here"; <i>invariant</i> "run = length of the stretch ending at i; best = the longest so far"; <i>trap</i> "equal neighbours must restart the run, and best must be updated inside the loop". Lesson 1.3 tests exactly that trap.</p>`
  },

  tryIt: [
    { type: "order",
      q: `<p>Put the six problem-solving stages in the order that a first pass through a problem follows.</p>`,
      items: ["Reinterpret the prompt", "Look for related problems", "Search for an approach", "Evaluate the approach", "Implement", "Evaluate the implementation"],
      explain: `<p>Understand the problem first, then connect it to what you know, then search for and check an approach before writing any code, and test last. In practice you loop back: a failing test in stage 6 often sends you to stage 1, because the contract was misread.</p>` },
    { type: "choose",
      q: `<p>Minute 24 of a weekday attempt. Hint 1 ("what does the brute force compute again and again?") showed you the repeated work, but you cannot yet see how to avoid it. What does the method tell you to do?</p>`,
      options: [
        { t: "Watch a video walkthrough of the problem to get unstuck faster", ok: false, why: "That jumps past the ladder and turns the attempt into reading a solution, which builds recognition, not recall. It also breaks the integrity rule for practice attempts." },
        { t: "Keep working on the bottleneck until hint 2 at minute 28, and log \"Search for an approach\" as the stage you are stuck in", ok: true, why: "You understand the problem and know the brute force, so you are stuck in the search stage. Four more minutes of your own work, then hint 2 names the state to keep." },
        { t: "Mark the attempt as failed and move on to the next problem", ok: false, why: "A weekday attempt runs to minute 40, and two more hint levels are still to come. Failing early throws away the part of the attempt where you learn most." }
      ] },
    { type: "write",
      q: `<p>You solved a problem with hint 2 on Monday 4 January 2027. Which retries does the app schedule, and on which dates? Then write the insight card's four fields for the worked example above, without looking back.</p>`,
      answer: `<p>A hinted solve gets an idea retry at +3 days (Thursday 7 January) and a code retry at +14 days (Monday 18 January). The card: trigger "longest run of consecutive elements, each compared only with the one before"; technique "one pass keeping the length of the run that ends here"; invariant "run = length of the stretch ending at i, best = longest so far"; trap "equal neighbours restart the run; update best inside the loop".</p>`,
      explain: `<p>Check your dates against the retry table: solved with hints means +3 for the idea and +14 for the code. For the card, the trigger should be words you could spot in a new statement, not the name of the technique.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Opening the solution as soon as you feel stuck, reading it, and counting the problem as understood.</p>`,
      fix: `<p>Name the stage you are stuck in and keep working until the next rung of the time ladder. If you do read the solution, follow the solution protocol: close it, explain it aloud, write it from a blank editor, and log the attempt as "read the solution" so the retries come back at +1, +3, +7 and +30 days.</p>` },
    { mistake: `<p>Starting to type code before the contract and an example solved by hand.</p>`,
      fix: `<p>Answer questions 1–3 first. The problem pages make you type the expected output of an example before the hints unlock. In a controlled experiment, students whose assessment tool scaffolded their reading of the problem prompt understood it better and were more likely to complete the task (<a href="https://doi.org/10.1145/3287324.3287374">Prather et al., 2019</a>).</p>` },
    { mistake: `<p>Measuring progress by the number of problems solved this week.</p>`,
      fix: `<p>Performance during practice is a poor guide to learning, as the rereaders in Roediger and Karpicke's study showed. Watch delayed retention instead: the pass rate of idea retries at +14 days and of code retries at +30 days, which the Progress screen shows first.</p>` },
    { mistake: `<p>Doing a "retry" the next morning from memory of yesterday's code, or with the old file open.</p>`,
      fix: `<p>A retry starts from the statement and a blank editor, at the scheduled gap. Recalling a solution after a few days of forgetting is harder, and that effort is what makes it last.</p>` },
    { mistake: `<p>Logging a miss as "careless" or "silly mistake".</p>`,
      fix: `<p>Pick the category that names what broke: an off-by-one loop bound, an update made before the query, an edge case missed. A named category can be drilled; "careless" cannot.</p>` }
  ],

  production: `<p>The same habits run good engineering teams. A blameless postmortem after an incident records what happened, the first point where things went wrong and the root-cause category, so that patterns across incidents become visible: that is a defect log for a team, and the public <i>Site Reliability Engineering</i> book from Google describes the practice. On-call rotations use timeboxed escalation, "work alone for a set time, then ask the next level", which is the time ladder. And code review checklists exist because people recognise a bug much more easily than they recall to check for it. The integrity rule has a work version too: an estimate, a test result or a benchmark is only useful if it records what really happened.</p>`,

  deeper: `<p><b>What the stage study did and did not show.</b> Loksa and colleagues ran two two-week web-development summer camps for 48 high school students (25 in the experimental camp, 23 in the control camp). The experimental camp was taught the six stages explicitly, got a handout and a token to track their current stage, was asked "Which problem-solving stage do you think you are in?" whenever they asked for help, and had context-sensitive problem-solving hints in their editor. Both camps completed similar amounts of the set work, but 11 experimental campers (44%) added features of their own against 4 control campers (17%), and the experimental group showed higher programming self-efficacy (confidence in their own ability) and was more independent. The learners were teenagers learning web programming, not engineers preparing for interviews, so treat the result as support for the idea, not as a measured promise.</p>
<p><b>Why the gaps grow.</b> Dunlosky and colleagues rated distributed practice as high utility: the same total study time works better spread over days than massed into one sitting. The retry schedule spreads your recall attempts, and it puts more of them on the problems you found hard.</p>
<p><b>Interleaving.</b> The weekly mixed sets hide which pattern a problem needs, because choosing the technique is the skill an unseen interview problem tests. Dunlosky and colleagues rated interleaved practice as moderate utility: promising, with less evidence behind it than practice testing.</p>
<p><b>Looking things up during practice.</b> Checking a Java API in the official documentation is not cheating, and it is how you work in your job. But log it as a hint level when it unblocked the approach rather than the syntax: the honest record is what makes the retry schedule work.</p>`,

  interview: {
    answer: `<p>"When I meet a problem I haven't seen, I work in stages. First I make sure I understand it: I restate the input and output, ask about edge cases like empty input or duplicates, and solve one small example by hand. Then I check the constraints to see what complexity I'm aiming for. I start from the brute force and say what it costs, look for the work it repeats, and design something that avoids it. Before I code I check that idea against the target and try to break it with one input. Then I code from the invariant and test with cases I picked in advance."</p>`,
    followups: [
      { q: "What do you do when you get stuck in an interview?", a: "I say which part I'm stuck on, for example \"I have the brute force but not the faster idea\", then go back to my hand example and look at what the brute force recomputes. If a hint comes, I repeat it in my own words and try it on the example." },
      { q: "How did you prepare for coding interviews?", a: "By recall rather than rereading: timed attempts with a fixed hint schedule, retries of the same problems from a blank editor days later, and a log of my mistakes by category, so I knew which kinds of bug I make and drilled those." }
    ]
  },

  recall: {
    line: "Six stages, six questions before code, hints at 20/28/33 and the solution at 40 (cap 60), retries from a blank editor scheduled by outcome, and tests before reveals because recognition is not recall.",
    cards: [
      { front: "Name the six problem-solving stages in order.", back: "Reinterpret the prompt; look for related problems; search for an approach; evaluate the approach; implement; evaluate the implementation." },
      { front: "When do hint 1, hint 2, the key idea and the full solution unlock, and what is the hard cap?", back: "Minutes 20, 28, 33 and 40; weekday attempts stop at 40, weekend attempts at the hard cap of 60." },
      { front: "Which retries follow \"read the solution\" (or a failed attempt)?", back: "Idea retries at +1 and +3 days, code retries at +7 and +30 days, all from the statement and a blank editor." },
      { front: "Why does rereading a solution feel more useful than it is?", back: "It builds recognition (the steps look right as you read them), not recall. Rereaders feel more confident but remember less after a week: 40% against 61% for repeated recall tests in Roediger and Karpicke (2006)." }
    ]
  },

  references: [
    { title: "Loksa et al. (2016): Programming, Problem Solving, and Self-Awareness: Effects of Explicit Guidance (CHI 2016)", url: "https://faculty.washington.edu/ajko/papers/Loksa2016ProgrammingProblemSolving.pdf" },
    { title: "Roediger and Karpicke (2006): Test-Enhanced Learning, Psychological Science 17(3)", url: "https://doi.org/10.1111/j.1467-9280.2006.01693.x" },
    { title: "Dunlosky et al. (2013): Improving Students' Learning With Effective Learning Techniques", url: "https://doi.org/10.1177/1529100612453266" }
  ],

  quick: [
    { type: "single", q: "In Roediger and Karpicke's first experiment, each student reread one passage and took a recall test on another. What happened on the final test one week later?",
      options: [
        { t: "The reread passage was recalled better, as it was after five minutes", ok: false, why: "Rereading won only on the five-minute test (81% against 75%). After two days and after a week the order was reversed." },
        { t: "The tested passage was recalled better: 56% against 42%", ok: true, why: "Retrieving the passage once protected it from forgetting; the reread passage lost more over the week." },
        { t: "There was no difference after a week", ok: false, why: "The difference after a week was 14 percentage points in favour of testing, and statistically reliable." }
      ] },
    { type: "short", q: "At which minute of an attempt does hint 2 (the key invariant or state) unlock?",
      answers: ["28", "minute 28", "28 minutes", "at 28"], why: "Hint 1 comes at 20, hint 2 at 28, the key idea at 33 and the full solution at 40." },
    { type: "match", q: "Match each of the six questions to its problem-solving stage.",
      pairs: [
        ["The contract", "Reinterpret the prompt"],
        ["One example solved by hand", "Reinterpret the prompt"],
        ["The bottleneck of the brute force", "Search for an approach"],
        ["The invariant and the input that breaks it", "Evaluate the approach"]
      ],
      why: "Questions 1–3 make sure you understand the problem; 4 and 5 search for an approach starting from the brute force; 6 evaluates the approach before you write code." }
  ]
};
