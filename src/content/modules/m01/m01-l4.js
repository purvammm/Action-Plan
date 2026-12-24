// Lesson 1.4 · Explaining while you code. A method lesson: the interview protocol, a think-aloud
// script with phrases for each step, taking hints, recovering from a mistake, and why being
// watched lowers performance (Behroozi et al. 2020) and what practice under observation does.
const STEPS = [
  ["Clarify", "restate; ask", "3–5 min"],
  ["Examples", "one by hand", "2–3 min"],
  ["Brute force", "say its cost", "2–3 min"],
  ["Improve", "bottleneck, invariant", "5–10 min"],
  ["Code", "narrate decisions", "12–15 min"],
  ["Test aloud", "example, then edges", "about 5 min"],
  ["Complexity", "time and space", "2–3 min"]
];
const SCRIPT = [
  ["Clarify", "\"Let me restate it to check I have it right: …\" · \"Can the input be empty? Can values repeat, or be negative?\" · \"What should I return if there is no answer?\" · \"Roughly how large can n get?\"", "Starting to code after reading the prompt once"],
  ["Examples", "\"Let me work a small example by hand: … so I expect 1440.\" · \"And one edge case: if k equals n, the answer is the total.\"", "Using only the example from the prompt"],
  ["Brute force", "\"The straightforward way is to add up every window. That's O(n · k): with n up to 10<sup>5</sup> it could be billions of additions, so I'd like something faster. Is it all right if I start from there?\"", "Skipping it because it is \"too obvious\""],
  ["Improve", "\"The brute force adds the same hours again and again. Neighbouring windows share k − 1 hours, so I can keep a running sum.\" · \"The invariant is: before hour i is added, the sum covers hours i − k to i − 1.\"", "Jumping to a technique name with no reason"],
  ["Code", "\"I'll build the first window, then slide it.\" · \"I'm using a long for the sum, because 10<sup>5</sup> hours of 10<sup>9</sup> tickets overflows an int.\" · \"Give me a moment to get this loop bound right.\"", "Reading out keystrokes, or long unannounced silences"],
  ["Test aloud", "\"Let me trace the example through the code: the sums are 1020, 1310, 1060, 1200, 1440, so 1440.\" · \"Now the edges: k = 1, k = n, very large counts.\"", "Saying \"I think it works\" without a trace"],
  ["Complexity", "\"One pass: O(n) time and O(1) extra space. Building the first window is part of the same O(n).\"", "Giving a complexity with no reason"]
];

export default {
  id: "m01-l4",
  minutes: 60,
  label: "Core",
  prereqs: ["m01-l3"],

  simple: `<p>In a coding interview you are scored on how you think, not only on the code you end with. So you say what you are doing as you do it: what you understood, which approach you chose and why, what you are writing, and how you are checking it. Explaining aloud is a skill like any other, and practising it while someone watches, even a phone camera, makes the real interview less stressful.</p>`,

  analogy: {
    text: `<p>A good station announcer does not just say "train delayed". She says what is happening, why, and what comes next: "The 18:30 to Pune is delayed by ten minutes because of a signal failure; it will now leave from platform 3." Passengers can plan around that. An interviewer is the passenger: tell them what you are doing, why, and what you will do next, and they can follow, help, and give you credit.</p>`,
    limit: `<p>An announcer reads out decisions that someone else has already made. In an interview you announce decisions while you are still making them, so "I'm not sure yet; let me check this on the example" is a perfectly good announcement.</p>`
  },

  how: `<p><b>What the interviewer scores.</b> The mock rubric in this course has five areas, the ones that interview guides and candidate reports keep naming: understanding the problem and asking clarifying questions; the approach, its complexity and its trade-offs; correct, readable code; testing and debugging, with edge cases chosen before running; and communication while coding. Time to a working solution matters too. Google's public interview tips say the interviewer is looking at your thought process, not only at the answer. Silence hides all of this. If you talk, a half-finished solution can still score well in four of the five areas.</p>
<p><b>The interview protocol.</b> Seven steps, in this order: <b>clarify</b> the contract, work <b>examples</b>, state the <b>brute force</b> and its cost, <b>improve</b> it and name the invariant, <b>code</b> it, <b>test aloud</b>, and state the <b>complexity</b>. It is the six questions of lesson 1.1 said out loud, plus the testing of lesson 1.3. Agree on the approach before you code: "Shall I code this?" gives the interviewer a chance to steer you while it is cheap. State the cost of each approach when you propose it, and sum up at the end.</p>
<p><b>A think-aloud script.</b> The phrases below come from the worked example, a Rail Saathi ticket-counter problem. Use them as a starting point, then make them your own: they should sound like you.</p>
<table>
<thead><tr><th>Step</th><th>What to say</th><th>What to avoid</th></tr></thead>
<tbody>
${SCRIPT.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("\n")}
</tbody>
</table>
<p>Narrate decisions and invariants, not keystrokes. A short silence is fine if you announce it ("let me think about the bound for a moment") and then share what you concluded.</p>
<p><b>Taking hints gracefully.</b> A hint is not a failure: interviewers expect to give some, and how you use one is part of the score. Repeat it in your own words, try it on the example aloud, and say what it changes: "So neighbouring windows overlap. On the example, going from hours 0–2 to 1–3 drops 120 and adds 410, so 1020 becomes 1310. That gives me a running sum." Do not claim you were about to do it, and do not argue with it. If you do not understand a hint, ask one short question about it.</p>
<p><b>Recovering from a mistake.</b> Name it, give the cause, fix it, and test again: "My loop runs one step too far: the last window ends at index n − 1, so the condition must be i &lt; n. Let me fix that and trace the example again." A bug you find yourself by testing aloud counts in your favour under testing and debugging. A bug you hide, or that the interviewer has to find for you, counts against you. If you are stuck rather than wrong, say which stage you are stuck in (lesson 1.1). If time is short, offer to code the brute force first: a working slow solution beats an unfinished fast one.</p>
<p><b>Why being watched lowers performance.</b> Behroozi and colleagues (2020) gave 48 computer-science students the same whiteboard problem (LeetCode 3, longest substring without repeating characters) with 30 minutes to solve it. Twenty-six worked as in a normal interview, thinking aloud with an experimenter in the room; twenty-two worked alone in a private room. In the watched group 61.5% failed the task, against 36.3% in the private group, and the median score was 1 of 3 test cases against 3 of 3. The watched group also showed higher stress and cognitive load, and many of those who failed never mentally ran their own code. Being watched and talking aloud were combined in that condition, so the study cannot separate the two; this course practises them together for the same reason.</p>
<p><b>Practising under mild observation.</b> Beilock and Carr (2001) trained novice golfers to putt in one of three ways: normally, while doing a second task at the same time, or under "self-consciousness", which the <a href="https://www.eurekalert.org/news-releases/470865">publisher's summary of the study</a> describes as putting in front of a video camera whose recordings would be reviewed. On a later high-pressure test, the paper reports that choking was unchanged by the dual-task training but eliminated by the self-consciousness training. That study used a motor skill, not problem solving, so take it as support for a cheap habit rather than as a measured promise for interviews. A related study found that pressure hurt maths problems that needed a lot of working memory, but not problems practised until the answer came straight from memory (<a href="https://doi.org/10.1037/0096-3445.133.4.584">Beilock et al., 2004</a>): templates you can write without thinking leave more of your attention for the new part of a problem. What to do:</p>
<ul>
<li>Record yourself: a phone voice memo or video while you solve and explain a problem, two minutes per explanation, played back once.</li>
<li>Let a friend watch, in person or on a screen share. The Mocks screen exports a mock pack: a printable sheet for the interviewer with the problem, the hints in order, the follow-ups and the rubric.</li>
<li>Run the app's <a href="#/mocks">mock interviews</a>. Each starts with a five-minute warm-up problem, because performance drops when you are watched.</li>
</ul>`,

  diagrams: [
    {
      id: "protocol", title: "The interview protocol, with a rough time budget for a 45-minute round",
      alt: "Seven boxes joined by arrows, in two rows. First row: Clarify (restate and ask, 3 to 5 minutes), Examples (one solved by hand, 2 to 3 minutes), Brute force (say its cost, 2 to 3 minutes), Improve (find the bottleneck and name the invariant, 5 to 10 minutes). An arrow leads down to the second row: Code (narrate decisions, 12 to 15 minutes), Test aloud (the example, then the edge cases, about 5 minutes), Complexity (time and space, 2 to 3 minutes). The budget adds up to between 31 and 44 minutes, leaving room for follow-up questions.",
      svg: `<svg viewBox="0 0 640 218" xmlns="http://www.w3.org/2000/svg">
${STEPS.map(([t, s, m], i) => {
  const row = i < 4 ? 0 : 1;
  const x = row === 0 ? 8 + i * 158 : 87 + (i - 4) * 158;
  const y = row === 0 ? 14 : 124;
  const arrow = (row === 0 && i < 3) || (row === 1 && i < 6) ? `<path class="ar" d="M ${x + 146} ${y + 33} L ${x + 156} ${y + 33}"/>` : "";
  return `<rect class="${i === 5 ? "c-alt" : i === 0 ? "c-hl" : "c-box"}" x="${x}" y="${y}" width="146" height="66" rx="8"/><text class="t t-b" x="${x + 73}" y="${y + 23}" text-anchor="middle">${t}</text><text class="t-s" x="${x + 73}" y="${y + 41}" text-anchor="middle">${s}</text><text class="t-s" x="${x + 73}" y="${y + 57}" text-anchor="middle">${m}</text>${arrow}`;
}).join("")}
<path class="ar" d="M 555 80 L 555 102 L 160 102 L 160 122"/>
<text class="t-s" x="320" y="212" text-anchor="middle">31–44 minutes in all, leaving time for follow-up questions</text>
</svg>`
    }
  ],

  example: {
    title: "A mock interview's code, with the spoken steps as comments",
    tabs: [
      { label: "BusiestWindow.java", file: "practice/examples/m01-l4/BusiestWindow.java",
        output: "sales = [120, 340, 560, 410, 90, 700, 650], k = 3\nwindow sums, traced aloud: 1020 1310 1060 1200 1440\nTest, the example: expect 1440, got 1440\nTest, k equal to n: expect 2870, got 2870\nTest, k = 1: expect 700, got 700\nTest, every hour the same: expect 600, got 600\nTest, large counts, beyond int: expect 3000000000, got 3000000000\nbrute force agrees on every test: true\nfirst draft: Index 7 out of bounds for length 7\n" }
    ],
    note: `<p>Run it with <code>java --source 21 BusiestWindow.java</code>. The problem: a Rail Saathi ticket counter records the tickets sold in each hour; return the largest total sold in any k consecutive hours. Here is the round as it was spoken, step by step.</p>
<ol>
<li><b>Clarify.</b> "So I get one count per hour and a window length k, and I return the largest sum of k consecutive counts. Can k be larger than the number of hours? Can a count be zero? Do you want the total or the hour where the window starts?" (Answers: 1 ≤ k ≤ n ≤ 10<sup>5</sup>, counts from 0 to 10<sup>9</sup>, the total.)</li>
<li><b>Examples.</b> "With 120, 340, 560, 410, 90, 700, 650 and k = 3, the windows sum to 1020, 1310, 1060, 1200 and 1440, so I expect 1440, the last three hours."</li>
<li><b>Brute force.</b> "Adding up every window is n − k + 1 windows of k additions: O(n · k). With n = 10<sup>5</sup> and k = n / 2 that is about 2.5 × 10<sup>9</sup> additions, too slow, but I'll keep it as a check."</li>
<li><b>Improve.</b> "Neighbouring windows share k − 1 hours. Keep the sum, add the hour that enters and subtract the hour that leaves: one pass, O(n). The sum needs a long."</li>
<li><b>Code.</b> The method <code>busiest</code>, with its invariant as a comment.</li>
<li><b>Test aloud.</b> The trace of the example, then k = n, k = 1, all hours equal and counts beyond the <code>int</code> range. The first draft used <code>i &lt;= sales.length</code>; tracing the last step aloud showed that it reads <code>sales[7]</code> in an array of length 7, which the last output line confirms. "My loop runs one step too far: the last window ends at index n − 1, so the condition is i &lt; n."</li>
<li><b>Complexity.</b> "O(n) time, O(1) extra space."</li>
</ol>`
  },

  tryIt: [
    { type: "order",
      q: `<p>Put the steps of the interview protocol in order.</p>`,
      items: ["Clarify the contract and the edge cases", "Work an example by hand", "State the brute force and its cost", "Improve it and name the invariant", "Code it", "Test it aloud on the example and the edge cases", "State the time and space complexity"],
      explain: `<p>Understanding first, then a correct slow idea, then a better one, agreed before any code. Testing comes after coding and before you sum up the complexity. The complexity of each idea is also mentioned when you propose it, so the last step is a summary.</p>` },
    { type: "choose",
      q: `<p>You are summing every window for the ticket-counter problem when the interviewer asks: "What if you didn't add the whole window up again each time?" Which reply uses the hint best?</p>`,
      options: [
        { t: "\"Yes, I was just about to do that.\"", ok: false, why: "It claims credit without showing anything, and the interviewer still cannot tell whether you understood the hint." },
        { t: "\"So neighbouring windows overlap. From hours 0–2 to hours 1–3 I drop 120 and add 410, so 1020 becomes 1310. I can keep a running sum: O(n) in all.\"", ok: true, why: "It restates the hint, tests it on the example aloud, and says what it changes, including the new complexity." },
        { t: "\"I think adding up every window is fine here, because the arrays in the examples are small.\"", ok: false, why: "It argues with the hint, and it ignores the constraints: n can be 10^5, where O(n · k) is far too slow." }
      ] },
    { type: "write",
      q: `<p>This lesson's first problem is <a href="https://leetcode.com/problems/is-subsequence/">Is Subsequence (LeetCode 392)</a>. Read its statement, then write what you would say in the first minute: restate the contract in your own words and ask three clarifying questions. Do not solve it yet.</p>`,
      answer: `<p>"Let me restate it: I get two strings, s and t, and return true if I can delete some characters of t, without changing the order of the rest, and be left with exactly s. A few questions: do the characters of s have to sit next to each other in t, or can there be gaps? Is an empty s a subsequence of any t? Can one character of t be matched to two characters of s? And which characters can appear, and how long can the strings be?"</p>`,
      explain: `<p>Check that your restatement mentions the order (it cannot change) and that gaps are allowed, because those are the two points people misread. Good clarifying questions target the edges: an empty string, repeated letters, and the size limits that set the target complexity.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Going silent for minutes while thinking, then announcing a finished answer.</p>`,
      fix: `<p>Think in small steps and say each one. A short silence is fine if you announce it ("let me check the loop bound for a moment") and share what you concluded.</p>` },
    { mistake: `<p>Narrating keystrokes: "now a for loop, i equals zero, open bracket…".</p>`,
      fix: `<p>Narrate decisions and invariants: what this loop keeps true, why this bound, why a <code>long</code>. The interviewer can read the syntax.</p>` },
    { mistake: `<p>Starting to code before the interviewer has agreed with the approach.</p>`,
      fix: `<p>State the approach and its complexity, then ask "Shall I code this?". Changing direction costs one sentence before coding and ten minutes after.</p>` },
    { mistake: `<p>Defending an approach after a hint points away from it, or pretending you had the idea already.</p>`,
      fix: `<p>Repeat the hint in your words, try it on the example aloud, and say what it changes. Using a hint well is scored; resisting it is not.</p>` },
    { mistake: `<p>Skipping the test-aloud step because time is short, or quietly fixing a bug without saying so.</p>`,
      fix: `<p>Trace at least the example through the code. When you find a bug, name it, fix it and trace again: finding your own bug counts in your favour.</p>` }
  ],

  production: `<p>Explaining while you work is a large part of engineering. In pair programming the driver narrates and the navigator checks, which is why some European employers interview in exactly that format. A good pull-request description says what changed, why, and how it was tested, the protocol in writing. On an incident call, the incident commander says aloud what is known, what is being tried and what comes next, so that everyone can follow and nobody repeats work. And "rubber duck debugging", explaining your code line by line to an object on your desk, works because putting each step into words forces you to trace what the code really does.</p>`,

  deeper: `<p><b>Reading the stress study carefully.</b> In Behroozi and colleagues' public condition, participants thought aloud while an experimenter watched; in the private condition they did neither. So the drop in performance belongs to the combination. The authors suggest interview formats that reduce it, such as a few minutes of private work before explaining. You can ask for this politely: "Would it be all right if I think quietly for a minute, then walk you through it?" Many interviewers will agree, but do not rely on it; practise thinking aloud instead.</p>
<p><b>The women in that study.</b> No woman in the watched group solved the task (5 of 5 failed), while every woman in the private group did (4 of 4). The numbers are far too small for a conclusion, and the authors treat it as a post-hoc observation, but it points at who loses most when interviews add pressure that the job does not.</p>
<p><b>Where the time ladder meets the protocol.</b> In practice sessions you work alone, so the protocol is silent until the debrief, where you explain the solution aloud for two minutes. In mocks and in M28 you do it live. Both use the same seven steps, so the habit carries over.</p>
<p><b>Two-problem rounds.</b> Some rounds give two easy-medium problems in 45 minutes. Shorten clarify and examples to a minute or two each and keep test aloud: it is the step that candidates most often skip under time pressure, and the one that catches the bugs.</p>`,

  interview: {
    answer: `<p>"Let me restate it: I get hourly ticket counts and a length k, and I return the largest total over any k consecutive hours. Can k exceed the number of hours, and can a count be zero? The brute force sums every window, O(n times k). But neighbouring windows share k minus one hours, so I'll keep a running sum, add the hour that enters and subtract the one that leaves: one pass, O(n) time, O(1) space, with a long for the sum, because a hundred thousand hours of up to a billion tickets overflows an int. Let me check that on the example before I code it."</p>`,
    followups: [
      { q: "What if the counts could be negative, for example refunds?", a: "A window of fixed length k still works, because each step adds one hour and removes one regardless of sign. It is variable-length windows that need non-negative values." },
      { q: "What if k changed with every query?", a: "Build prefix sums once in O(n); then any window total is prefix[r + 1] minus prefix[l], so each query is O(1)." }
    ]
  },

  recall: {
    line: "Clarify, examples, brute force, improve, code, test aloud, complexity; narrate decisions, use hints on the example, name and fix your own bugs, and practise while watched.",
    cards: [
      { front: "The seven steps of the interview protocol, in order?", back: "Clarify, examples, brute force, improve, code, test aloud, complexity." },
      { front: "How do you take a hint well?", back: "Repeat it in your own words, try it on the example aloud, and say what it changes. Ask one short question if it is unclear; never claim you had it already." },
      { front: "You find a bug while testing aloud. What do you say and do?", back: "Name the bug and its cause, fix the line, and trace the example again on the corrected code." },
      { front: "What did Behroozi et al. (2020) find, and what helps?", back: "Watched while thinking aloud, 61.5% of students failed a whiteboard task, against 36.3% working alone. Practise under mild observation: record yourself, have a friend watch, run mocks." }
    ]
  },

  references: [
    { title: "Behroozi et al. (2020): Does Stress Impact Technical Interview Performance? (ESEC/FSE 2020, open copy)", url: "https://par.nsf.gov/servlets/purl/10196170" },
    { title: "Beilock and Carr (2001): On the fragility of skilled performance: what governs choking under pressure?", url: "https://doi.org/10.1037/0096-3445.130.4.701" },
    { title: "Google Careers: interview tips", url: "https://www.google.com/about/careers/applications/interview-tips/" }
  ],

  quick: [
    { type: "order", q: "Put the interview protocol in order.",
      items: ["Clarify", "Examples", "Brute force", "Improve", "Code", "Test aloud", "Complexity"],
      why: "Understand, then a correct slow idea, then a better one agreed before coding; then test, and sum up the cost." },
    { type: "single", q: "Halfway through coding you notice that your loop reads one element past the end of the array. What is the best response?",
      options: [
        { t: "Fix it quietly and carry on, so the interviewer does not notice", ok: false, why: "Silent fixes hide the debugging skill that the rubric scores, and the interviewer may have noticed anyway." },
        { t: "Say what is wrong and why, fix the bound, and trace the example again", ok: true, why: "Naming the bug, its cause and the fix, then re-testing, shows testing and debugging, which the rubric scores." },
        { t: "Leave it and mention it at the end if there is time", ok: false, why: "The bug will spoil every later trace, and leaving known-wrong code looks worse than fixing it now." }
      ] },
    { type: "multi", q: "Which of these are ways to practise under mild observation?",
      options: [
        { t: "Recording yourself on your phone while you solve and explain a problem", ok: true, why: "A camera adds a little self-consciousness, the condition that protected Beilock and Carr's golfers under later pressure." },
        { t: "Solving while a friend watches on a screen share", ok: true, why: "A real observer is closest to an interview, and the mock pack gives the friend a rubric." },
        { t: "Reading model explanations until they feel familiar", ok: false, why: "That is rereading: it builds recognition and confidence, not the ability to perform while watched." },
        { t: "Running the app's mock interviews with the clock on", ok: true, why: "A timed mock that starts with a warm-up problem rehearses the whole round under realistic pressure." }
      ] }
  ]
};
