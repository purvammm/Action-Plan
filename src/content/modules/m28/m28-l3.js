// Lesson 28.3 · AI-enabled rounds. A method lesson: what the AI-enabled and code-comprehension
// rounds are (dated reports), plan first, prompt second, verify everything, log what the assistant
// got wrong, and the integrity rules for rounds where AI is not allowed. The practice is the
// scripted, offline assistant on the codebase screen (#/codebase, COURSE.codebase), whose replies
// were each checked by applying them to the project (practice/banks/codebase/verify.mjs). Outputs
// come from JDK 21 runs of practice/examples/m28-l3/CheckTheClaim.java and SubListView.java.
const LOOP = [
  ["Plan", "yours, written"], ["Prompt", "context, one ask"], ["Read", "every line"],
  ["Verify", "tests, docs, a run"], ["Decide", "use, fix or reject"], ["Log", "what it got wrong"]
];
const FLAWS = [
  ["An off-by-one at a boundary", "a loop to <code>i &lt;= n</code> over n elements; <code>hi = mid</code> where the search needs <code>mid - 1</code>", "Test both sides of every boundary the reply touches"],
  ["A missed edge case", "nothing handles an empty input, a duplicate key or a value of zero", "Run the case the reply did not mention"],
  ["It passes the visible test and breaks another", "a special case for the test's own input, or a check switched off", "Run the whole suite, not the one test"],
  ["A false claim about the JDK", "\"<code>Arrays.asList</code> gives you an <code>ArrayList</code>\"; \"a <code>HashMap</code> keeps insertion order\"", "The Javadoc, or a three-line experiment"],
  ["Stale state", "a value copied before an update and used after it", "Find every write to the state it depends on"],
  ["An unmeasured performance claim", "\"this is faster because it avoids a loop\"", "Measure, at two sizes"]
];

export default {
  id: "m28-l3",
  minutes: 60,
  label: "Core",
  prereqs: ["m28-l2"],

  simple: `<p>Some companies now run coding rounds in which you may use an AI assistant, and they watch how you use it. An assistant answers fast and sounds sure even when it is wrong. The skill is to plan first, prompt second, check every reply, and keep a log of what the assistant got wrong. In rounds where AI is not allowed, which is still most online assessments and interviews, using one is cheating and can get you disqualified.</p>`,

  analogy: {
    text: `<p>A colleague who joined last week answers every question at once and with complete confidence. Usually they are right; sometimes they have misremembered an API or missed one of the team's rules. You use their help, but you read their pull requests line by line and run the tests before you merge.</p>`,
    limit: `<p>A colleague learns from your review and gets to know the codebase. The assistant in a round knows only what is in the conversation, and it can make the same mistake again five minutes later.</p>`
  },

  how: `<p><b>Where the format comes from.</b> In July 2025 Wired reported, from internal messages seen by 404 Media, that Meta was developing a coding interview in which candidates have access to an AI assistant. Candidate guides report that from October 2025 it replaced one of the two onsite coding rounds: 60 minutes in CoderPad, with a built-in assistant, on a multi-file project. In May 2026 Business Insider reported that Google would pilot a "code comprehension" round with an approved assistant (Gemini), in which candidates read, debug and optimise existing code, and that interviewers would evaluate AI fluency, including prompt engineering, output validation and debugging. Most employers still forbid AI in interviews: Amazon's guidelines, reported in February 2025, ask candidates not to use generative AI tools unless explicitly permitted and warn that breaking the rule may lead to disqualification. Check the rules of every round you are invited to.</p>
<p><b>What interviewers watch.</b> The same things as in any round, plus judgement about the assistant: whether you understood the problem before asking anything, whether your prompts were precise, whether you checked what came back, and whether you said so when it was wrong.</p>
<p><b>1. Plan first.</b> Before you type a prompt, write what you will change and how you will know it worked: the file, the rule it must follow, and the test or input that will prove it. The <a href="#/codebase">codebase round</a> keeps its assistant locked until you have written such a plan. A study of students using generative AI (Prather and colleagues, 2024) found that those who did well used it to write code they already intended to write and could ignore its wrong suggestions; those who struggled had their difficulties made worse, and some finished believing they had done better than they had. A plan is what lets you tell a good reply from a bad one.</p>
<p><b>2. Prompt second.</b> A good prompt gives the assistant what it cannot know: the failing test and its exact message, the method involved, the rule from the README, and the constraint that matters. Ask for one thing at a time, and ask for the reasoning or a test with it. Asking it to attack your own code works well: "Here is my sliding window and a brute force for the same task. Find the shortest input on which they disagree." A prompt such as "fix the tests" gives it nothing to reason from and you nothing to check.</p>
<p><b>3. Verify everything.</b> Treat each reply as a pull request from a stranger:</p>
<ul>
<li>Read every line, and say what it does. You must be able to explain any code you submit.</li>
<li>Check it against the specification and the invariants, not only against the test you were fixing.</li>
<li>Run the whole suite, then the case the reply is most likely to get wrong: a boundary, an empty input, a duplicate, the first or the last element.</li>
<li>Check every claim about Java in the Javadoc or with an experiment of a few lines (the worked example), and make the experiment test the claim itself.</li>
<li>Measure every claim about speed. Passing tests say nothing about time.</li>
</ul>
<p><b>4. Log what it got wrong.</b> Keep a short defect log for the assistant: the claim, what you checked, what you found. The codebase round records your verdicts and the flaws and exports them as Markdown. Over a few rounds the log shows which kinds of reply you tend to trust too easily. These are the kinds that recur:</p>
<table>
<thead><tr><th>The flaw</th><th>What it looks like</th><th>The check that catches it</th></tr></thead>
<tbody>
${FLAWS.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td>${c}</td></tr>`).join("\n")}
</tbody>
</table>
<p><b>Say it aloud.</b> "The assistant says <code>Arrays.asList</code> gives me an <code>ArrayList</code>. The Javadoc says it is a fixed-size list backed by the array, so <code>add</code> would throw; I'll copy it into a new <code>ArrayList</code> instead." Rejecting a plausible wrong reply, with the reason, is some of the strongest evidence of judgement you can give in this format.</p>
<p><b>The integrity rules when AI is not allowed.</b> No assistant in any form: no chat tab, no IDE plugin with inline completion (switch it off before the round, or use the plain editor), no browser extension, no second device, and not "just for syntax". Read the platform's rules and tick its honour checklist honestly; assessments may record the screen or the camera and flag pasted code. If you are unsure whether a tool is allowed, ask the recruiter in writing before the round. In this course the same rule holds for practice, OA simulations and mocks: no AI anywhere except this module's scripted simulation, because practising without it is the only way to know what you can really do. In rounds that do allow AI, use only the assistant provided, and say when you use it.</p>
<p><b>This session.</b> After the lesson, do task 3 of the codebase round on your machine, measuring before and after. Then, on the <a href="#/codebase">codebase round</a> page, write a plan for each task and judge every scripted reply before you see its verdict, giving your reason. Where a reply proposes a change, apply it to a copy of your project and run the tests: that is the verification habit in its purest form. Finish by downloading the log of what the assistant got wrong.</p>`,

  diagrams: [
    {
      id: "ai-loop", title: "The loop for every reply in an AI-enabled round",
      alt: "Six boxes in a loop. Top row, left to right: Plan (yours, written), Prompt (context and one ask), Read (every line). An arrow goes down from Read to Verify (tests, docs and a run) at the right of the bottom row. Bottom row, right to left: Verify, Decide (use, fix or reject), Log (what it got wrong). An arrow goes up from Log back to Plan.",
      svg: `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg">
${LOOP.map(([t, s], i) => { const top = i < 3, col = top ? i : 5 - i, x = 20 + col * 196, y = top ? 20 : 150, cls = i === 0 ? "c-hl" : i === 3 ? "c-alt" : "c-box"; return `<rect class="${cls}" x="${x}" y="${y}" width="168" height="72" rx="10"/><text class="t t-b" x="${x + 84}" y="${y + 31}" text-anchor="middle">${t}</text><text class="t-s" x="${x + 84}" y="${y + 52}" text-anchor="middle">${s}</text>`; }).join("")}
<path class="ar" d="M 190 56 L 212 56"/><path class="ar" d="M 386 56 L 408 56"/>
<path class="ar" d="M 496 94 L 496 146"/>
<path class="ar" d="M 408 186 L 386 186"/><path class="ar" d="M 212 186 L 190 186"/>
<path class="ar" d="M 104 148 L 104 96"/>
</svg>`
    }
  ],

  example: {
    title: "Checking six confident claims about Java with experiments of a few lines",
    tabs: [
      { label: "CheckTheClaim.java", file: "practice/examples/m28-l3/CheckTheClaim.java",
        output: "1. claim: Arrays.asList gives you an ArrayList, so you can add a station to it\n   observed: add threw UnsupportedOperationException; the list is a java.util.Arrays$ArrayList\n   verdict: false\n2. claim: two Integer counts with the same value are ==, so get(a) == get(b) compares counts\n   observed: 127 == 127 is true, but 1000 == 1000 is false; equals gives true\n   verdict: false\n3. claim: Math.abs never returns a negative number, so Math.abs(hash) % 10 is a safe index\n   observed: Math.abs(-2147483648) is -2147483648, so the index is -8 (with % 16 it would be 0, which hides the problem)\n   verdict: false\n4. claim: ArrayDeque.poll() on an empty deque returns null instead of throwing\n   observed: poll() returned null\n   verdict: true\n5. claim: \"SUR,VDR,,\".split(\",\") gives four fields, the last two empty\n   observed: 2 fields: [SUR, VDR]; split(\",\", -1) gives 4\n   verdict: false\n6. claim: Long.MAX_VALUE + 1 wraps round to Long.MIN_VALUE with no error, and Math.addExact would throw\n   observed: the sum is -9223372036854775808; Math.addExact threw ArithmeticException\n   verdict: true\n4 of 6 confident claims were false\n" }
    ],
    note: `<p>Run it with <code>java --source 21 CheckTheClaim.java</code>, or type the same lines into <code>jshell</code>. Each claim is the kind of sentence an assistant says with complete confidence; each experiment takes a minute.</p>
<ul>
<li><b>Claim 1.</b> <code>Arrays.asList</code> returns a fixed-size list backed by the array, so <code>add</code> throws. Its class is <code>java.util.Arrays$ArrayList</code>, a private class that only shares the name, which is part of why the claim sounds right. Copy it into <code>new ArrayList&lt;&gt;(…)</code> when you need to grow it.</li>
<li><b>Claim 2.</b> <code>==</code> on two <code>Integer</code> objects compares references. Values from -128 to 127 come from a cache, so small tests pass and real counts fail. Use <code>equals</code>, or unbox to <code>int</code>.</li>
<li><b>Claim 3.</b> <code>Math.abs(Integer.MIN_VALUE)</code> is still negative, because +2³¹ does not fit in an <code>int</code>; use <code>Math.floorMod(hash, buckets)</code>. Notice the design of the experiment: with 16 buckets the index happens to be 0, because 2³¹ is a multiple of 16, so a check of the index alone would have "confirmed" the claim. Test the claim itself, not a convenient consequence of it.</li>
<li><b>Claims 4 and 6</b> are true. An assistant is right often enough to be useful, which is exactly why checking has to be a habit rather than a reaction to a reply that looks odd.</li>
<li><b>Claim 5.</b> <code>split</code> removes trailing empty strings unless you pass a negative limit, a classic source of lost fields when parsing input lines.</li>
</ul>`
  },

  tryIt: [
    { type: "order",
      q: `<p>Put the loop for one reply in an AI-enabled round in order.</p>`,
      items: [
        "Write your own plan: the change, the rule it must follow, the test that proves it",
        "Prompt with the context: the failing test and its message, the method, the rule",
        "Read every line of the reply and say what it does",
        "Verify: the whole suite, the boundary case, any JDK claim in the Javadoc",
        "Decide: use it, fix it or reject it, and say why aloud",
        "Log what the assistant got wrong"
      ],
      explain: `<p>The plan comes before the prompt, because it is what you judge the reply against. Verification comes before the decision, and the log closes the loop so that the next round starts with your own list of things to check.</p>` },
    { type: "choose",
      q: `<p>In the codebase round, the test <b>cancelling a booking keeps the next passenger's seat</b> fails. Which prompt is the best start?</p>`,
      options: [
        { t: "\"Fix the failing test.\"", ok: false, why: "No context and no rule: the assistant may simply make the test pass, for example by removing what it protects, and you have nothing to judge the reply against." },
        { t: "\"The test cancels a booking, then a passenger boarding at its destination gets a seat someone else holds (expected S1-02, was S1-01). The README says a journey from stop a to stop b uses segments a to b - 1. Which method on the cancel path could free a segment outside the cancelled journey, and why?\"", ok: true, why: "It gives the scenario, the exact message and the rule, and asks for one specific thing with its reasoning, so the reply can be checked against the rule." },
        { t: "\"Rewrite SeatMap so that it is correct.\"", ok: false, why: "It invites a large unreviewable change, and it assumes where the bug is before you have looked." }
      ] },
    { type: "predict",
      q: `<p>An assistant tells you: "<code>subList</code> returns a copy, so clearing it leaves the original list alone." Predict what this prints.</p>
<pre><code>List&lt;String&gt; route = new ArrayList&lt;&gt;(List.of("AMD", "NAD", "VDR", "SUR", "MUM"));
List&lt;String&gt; middle = route.subList(1, 3);
middle.clear();
System.out.println(route);</code></pre>`,
      answer: "[AMD, SUR, MUM]", accept: ["[AMD, SUR, MUM]", "AMD, SUR, MUM", "[AMD,SUR,MUM]", "AMD SUR MUM"],
      explain: `<p>The claim is false. <code>subList(1, 3)</code> is a view of elements 1 and 2 of the original list, NAD and VDR, so clearing the view removes them from <code>route</code>. The run of <code>SubListView.java</code> prints <code>[AMD, SUR, MUM]</code>. If you need a copy, write <code>new ArrayList&lt;&gt;(route.subList(1, 3))</code>.</p>` }
  ],

  mistakes: [
    { mistake: `<p>Prompting before understanding: pasting the failing test into the assistant in the first minute.</p>`,
      fix: `<p>Read the README and the test, write a plan, then prompt. Without a plan you cannot tell a good reply from a confident wrong one.</p>` },
    { mistake: `<p>Accepting a change because the target test passes.</p>`,
      fix: `<p>Run the whole suite and the boundary case the change touches, and ask what else it changes. A reply can pass the visible test by deleting the behaviour the test protects.</p>` },
    { mistake: `<p>Trusting a confident claim about the JDK, or about speed, because it sounds expert.</p>`,
      fix: `<p>Check JDK claims in the Javadoc or with a three-line experiment, and measure speed claims. The tone of a reply says nothing about whether it is right.</p>` },
    { mistake: `<p>Pasting the assistant's code without reading it, then being unable to explain a line when the interviewer asks.</p>`,
      fix: `<p>Read every line and say what it does before you run it. In this format you are judged on owning the code, not on how much you generated.</p>` },
    { mistake: `<p>Using an assistant "just for syntax" in a round where AI is not allowed, or leaving an AI completion plugin switched on in the IDE.</p>`,
      fix: `<p>That breaks the rules and can disqualify you. Switch the plugin off, use the plain editor, and ask the recruiter beforehand if you are unsure what is allowed.</p>` }
  ],

  production: `<p>At work an assistant's code is reviewed like anyone else's: by reading it, by the tests, and by the people who will maintain it. Teams that use assistants well keep the tests as the guardrail, ask for small changes, and review the diff rather than the explanation. Most companies also have rules about what may be sent to an external service: never paste credentials, API keys or customers' personal data into one (a Rail Saathi PNR comes with a passenger's name and age), and check whether the company allows its source code to leave its systems at all. Licensing matters too: generated code can resemble code under a licence your project cannot accept. And the skill this lesson trains, checking a fluent answer against the specification and a real run, is the same one you need when you review a colleague's pull request or read a confident answer on a forum.</p>`,

  deeper: `<p><b>The study behind "plan first".</b> Prather and colleagues (ICER 2024) observed 21 novice programmers solving a problem with generative AI tools, using observation, interviews and eye tracking. Twenty of the 21 finished, but the sessions split in two. Students who accelerated used the tools to produce code they already meant to write and ignored unhelpful or wrong inline suggestions. Students who struggled kept their earlier difficulties, gained new ones, and several came away with an illusion of competence: they thought they had done better than they had. The difference was not access to the tool but having a plan to judge it by.</p>
<p><b>Automation bias.</b> The habit of accepting a machine's suggestion without checking it has a name: automation bias. A timed interview invites it: the reply arrives in seconds, it is phrased with confidence, and you are short of time. The fixes are mechanical on purpose: a written plan, a fixed verification checklist, and a log that shows you your own pattern of misplaced trust.</p>
<p><b>When the assistant is right.</b> In the codebase round several replies are correct. Recognising a correct reply quickly, checking it once and moving on, is as much part of the skill as catching a wrong one: the aim is calibrated trust, not suspicion of everything. Your log should show both kinds of mistake, trusting a wrong reply and doubting a right one.</p>
<p><b>Disagreeing in front of an interviewer.</b> Be specific and neutral: name the input or the rule, show the evidence, and say what you will do instead. "Its claim about <code>split</code> is wrong: trailing empty fields are dropped unless the limit is negative, so I'll call <code>split(",", -1)</code>." There is no need to argue with the assistant; the interviewer is the audience.</p>`,

  interview: {
    answer: `<p>"I'll read the code and write my plan before I ask the assistant anything, so I know what a right answer looks like. Then I'll use it for well-defined pieces, giving it the failing test, the method and the rule from the README. Every reply gets the same checks: I read every line, run the whole suite and the boundary case, and check any claim about Java in the docs or with a quick experiment. If it's wrong, I'll say why and do it myself."</p>`,
    followups: [
      { q: "The assistant's change makes the failing test pass. Are you done?", a: "No. I run the whole suite, test the boundary or edge case the change touches, and read what else it changed. A change can pass the visible test by removing the behaviour the test protects." },
      { q: "What would you never paste into an AI assistant at work?", a: "Credentials, keys and secrets, customers' personal data, and any code or data the company does not allow outside its systems. I check the company's policy first, and I use only the tools it approves." }
    ]
  },

  recall: {
    line: "Plan first, prompt second with the context, verify every reply (whole suite, the boundary case, the Javadoc, a measurement), log what it got wrong; where AI is not allowed, no assistant in any form.",
    cards: [
      { front: "The four habits of an AI-enabled round?", back: "Plan first (your change and how you will prove it), prompt second (the test, its message, the method, the rule), verify everything (read, whole suite, edge case, docs, measure), and log what the assistant got wrong." },
      { front: "Six ways a confident reply can be wrong?", back: "An off-by-one at a boundary; a missed edge case; passing the visible test by breaking another; a false claim about the JDK; stale state, such as a cache of replaced records; an unmeasured performance claim." },
      { front: "How do you check a claim about Java during a round?", back: "In the Javadoc, or with a few lines in jshell or java --source 21 that test the claim itself, not a consequence that might hold by luck." },
      { front: "The rule in a round where AI is not allowed?", back: "No assistant in any form: no chat, no IDE completion plugin, no extension, no second device. If you are unsure, ask the recruiter in writing beforehand. Breaking it can disqualify you." }
    ]
  },

  references: [
    { title: "Prather et al. (2024): The Widening Gap: The Benefits and Harms of Generative AI for Novice Programmers (ICER 2024)", url: "https://doi.org/10.1145/3632620.3671116" },
    { title: "Wired (July 2025): Meta Is Going to Let Job Candidates Use AI During Coding Tests", url: "https://www.wired.com/story/meta-ai-job-interview-coding/" },
    { title: "The Times of India (February 2025), on Amazon's guideline against generative AI in interviews", url: "https://timesofindia.indiatimes.com/technology/tech-news/amazon-to-job-seekers-to-ensure-a-fair-and-transparent-recruitment-process-please-do-not-/articleshow/118626691.cms" }
  ],

  quick: [
    { type: "single", q: "In an AI-enabled round, when should you first prompt the assistant?",
      options: [
        { t: "In the first minute, with the failing test, to save time", ok: false, why: "Without your own understanding and plan you cannot judge the reply, and interviewers see that you skipped the thinking." },
        { t: "After you have read the relevant code and written a plan: the change, the rule it must follow and the test that proves it", ok: true, why: "The plan is the yardstick for every reply, and it lets you ask a precise question." },
        { t: "Never: using the assistant counts against you even when it is allowed", ok: false, why: "In formats that allow it, interviewers want to see you use it well; refusing it entirely can cost you time and the chance to show judgement." }
      ] },
    { type: "multi", q: "An assistant's change makes the failing test pass. Which checks should you still do?",
      options: [
        { t: "Run the whole test suite", ok: true, why: "A change can pass one test by breaking the behaviour another test protects." },
        { t: "Test the boundary or edge case the change touches", ok: true, why: "Off-by-ones and missed edge cases are the commonest flaws in plausible replies." },
        { t: "Check any claim it made about the JDK in the Javadoc or with a short experiment", ok: true, why: "Confident false claims about APIs are common, and they lead to code that fails on the first real input." },
        { t: "Ask the assistant whether its change is correct", ok: false, why: "Its confidence is not evidence; the checks have to come from you and a real run." }
      ] },
    { type: "single", q: "Your OA has no AI permission. Your IDE's AI completion plugin is switched on by default. What do you do?",
      options: [
        { t: "Leave it on but accept only small completions of syntax", ok: false, why: "Any AI assistance breaks the rule, and the assessment may record or detect it." },
        { t: "Switch it off, or use the plain editor, before the clock starts", ok: true, why: "No assistant in any form is the rule; switching it off before you start removes the risk entirely." },
        { t: "Use it only after the hard task is solved, to tidy the code", ok: false, why: "The rule covers the whole assessment, not only the solving." }
      ] }
  ],

  extraFiles: [
    { file: "practice/examples/m28-l3/SubListView.java", run: true, output: "[AMD, SUR, MUM]\n" }
  ]
};
