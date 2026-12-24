export default {
  id: "P1472",
  source: "LeetCode 1472",
  site: "leetcode",
  num: 1472,
  title: "Design Browser History",
  url: "https://leetcode.com/problems/design-browser-history/",
  difficulty: "Medium",
  tier: 1,
  minutes: 15,
  patterns: ["design", "stack"],
  module: "m27",

  contract: `<p>Design a class <code>BrowserHistory</code> for a browser with a single tab. The constructor opens <code>homepage</code>. <code>visit(url)</code> opens <code>url</code> from the current page and erases every page you could have reached with forward. <code>back(steps)</code> moves back up to <code>steps</code> pages, stopping at the homepage if the history is shorter, and returns the page it ends on. <code>forward(steps)</code> moves forward up to <code>steps</code> pages, stopping at the newest page, and returns the page it ends on.</p>`,
  clarify: [
    { q: "What happens if I ask to go back further than the history allows?", a: "It is not an error. The browser goes back as far as it can, to the homepage, and returns that page. forward works the same way at the other end." },
    { q: "Does visit keep the pages I could have gone forward to?", a: "No. Visiting from the middle of the history erases every forward page. The pages behind the current one are kept, so back still reaches them." },
    { q: "What if I visit the page I am already on?", a: "It is a new entry. The history grows by one page, and back(1) returns the same address." },
    { q: "How many calls, and how large are the steps?", a: "At most 5000 calls in total, steps between 1 and 100, and addresses of 1 to 20 lower-case letters and dots." }
  ],
  constraints: `<p>1 ≤ <code>homepage.length</code>, <code>url.length</code> ≤ 20 · addresses use lower-case letters and <code>.</code> · 1 ≤ <code>steps</code> ≤ 100 · at most 5000 calls to <code>visit</code>, <code>back</code> and <code>forward</code> in total</p>`,
  target: `<p>5000 calls with at most 100 steps each is at most 5·10⁵ single steps, so even walking one page at a time passes. What the interviewer is checking is the design: a clear statement of what each field means and what each call preserves. With an <code>ArrayList</code> and two indexes, every call is O(1) (amortised for <code>visit</code>), and no page is ever copied or deleted one by one.</p>`,
  handExample: {
    input: "BrowserHistory(\"rs.in\"), visit(\"pnr.in\"), visit(\"fares.in\"), back(2), visit(\"seats.in\"), forward(1), back(1). What do the three moves return?",
    answer: "rs.in, seats.in, rs.in",
    accept: ["rs.in, seats.in, rs.in", "[rs.in, seats.in, rs.in]", "rs.in seats.in rs.in"],
    explain: `<p><code>back(2)</code> goes from <code>fares.in</code> past <code>pnr.in</code> to <code>rs.in</code>. Visiting <code>seats.in</code> from there erases the forward pages <code>pnr.in</code> and <code>fares.in</code>, so the history is now <code>rs.in</code>, <code>seats.in</code>. <code>forward(1)</code> has nowhere to go beyond <code>seats.in</code>, and <code>back(1)</code> returns <code>rs.in</code>.</p>`
  },
  six: {
    contract: "One tab: start at the homepage; visit opens a page and erases the forward history; back and forward move up to steps pages, stopping at either end, and return the page they reach.",
    constraints: "At most 5000 calls and steps ≤ 100, so any sensible design is fast enough; aim for O(1) per call and an invariant you can state.",
    example: "rs.in, visit pnr.in, visit fares.in, back(2) → rs.in; visit seats.in erases pnr.in and fares.in; forward(1) → seats.in; back(1) → rs.in.",
    brute: "A list of pages: visit deletes everything after the current page and appends; back and forward move one page at a time. O(n) per visit and O(steps) per move.",
    bottleneck: "Deleting forward pages one by one and walking step by step. The pages after the current one never need deleting: remember where the live history ends, and jump with index arithmetic.",
    invariant: "pages[0..last] is the reachable history and 0 ≤ cur ≤ last; any entries after last are dead. It breaks if visit forgets to cut the history at cur, or if forward clamps to the list size instead of last."
  },
  hints: {
    h1: `<p>Picture the history as a row of pages with a marker on the current one. What exactly happens to the pages to the right of the marker when you visit a new page, and do they have to disappear from memory?</p>`,
    h2: `<p>Keep the pages in an <code>ArrayList&lt;String&gt;</code> with two indexes: <code>cur</code>, the current page, and <code>last</code>, the newest page that forward can still reach. Write down how each of the three calls changes <code>cur</code> and <code>last</code>.</p>`,
    idea: `<p><code>visit</code>: <code>cur++</code>; append the address if <code>cur == pages.size()</code>, otherwise overwrite <code>pages[cur]</code>; then <code>last = cur</code>. <code>back</code>: <code>cur = Math.max(0, cur - steps)</code>. <code>forward</code>: <code>cur = Math.min(last, cur + steps)</code>. Both return <code>pages.get(cur)</code>. Entries after <code>last</code> stay in the list but are never read.</p>`
  },
  steps: [
    { label: "Choose the state", html: `<p>An <code>ArrayList&lt;String&gt; pages</code>, the index <code>cur</code> of the current page and the index <code>last</code> of the newest page forward can reach. The homepage is <code>pages[0]</code>, and <code>cur = last = 0</code>.</p>` },
    { label: "Visit: move on, then cut off the forward pages", html: `<p>Increase <code>cur</code>. If it equals the list size, append the address; otherwise overwrite <code>pages[cur]</code>, which holds a page that is dead or about to be erased. Then set <code>last = cur</code>: every page after the new current page is now unreachable.</p>` },
    { label: "Back: jump and clamp at the homepage", html: `<p><code>cur = Math.max(0, cur - steps)</code>, then return <code>pages.get(cur)</code>. No loop is needed.</p>` },
    { label: "Forward: jump and clamp at the live end", html: `<p><code>cur = Math.min(last, cur + steps)</code>, then return <code>pages.get(cur)</code>. Clamp to <code>last</code>, not to <code>pages.size() - 1</code>: the slots after <code>last</code> hold pages that a visit erased.</p>` }
  ],
  correctness: `<p><b>Invariant.</b> Between calls: (1) <code>pages[0..last]</code> lists, in order, exactly the pages of the current history, the homepage first; (2) the current page is <code>pages[cur]</code> and 0 ≤ <code>cur</code> ≤ <code>last</code>.</p>
<p><b>Initialisation.</b> After the constructor, <code>pages = [homepage]</code> and <code>cur = last = 0</code>, so both parts hold.</p>
<p><b>Maintenance.</b> <i>visit(url).</i> By the contract the new history is the old <code>pages[0..cur]</code> followed by <code>url</code>, which becomes current. After <code>cur++</code>, writing <code>url</code> at index <code>cur</code> (appending if the list is exactly that long) and setting <code>last = cur</code> makes <code>pages[0..last]</code> exactly that list, with <code>cur = last</code>. The old pages after the old current page now lie beyond <code>last</code>, so they are dead, as the contract requires. <i>back(steps).</i> The browser can move at most <code>cur</code> pages back, so it moves <code>min(steps, cur)</code> pages and lands on index <code>cur − min(steps, cur) = max(0, cur − steps)</code>. The history does not change, and the new index lies between 0 and the old one, so (1) and (2) hold. <i>forward(steps).</i> There are <code>last − cur</code> pages ahead, so the browser moves <code>min(steps, last − cur)</code> pages and lands on <code>min(last, cur + steps)</code>, which keeps (2).</p>
<p><b>Conclusion.</b> Every move returns <code>pages.get(cur)</code>, which by (2) is the current page, and by (1) the dead entries after <code>last</code> are never returned, because <code>cur</code> never passes <code>last</code>.</p>`,
  complexity: `<p><b>Time.</b> <code>visit</code> does one <code>ArrayList.add</code> (amortised O(1): when the backing array is full, Java copies it into one about 1.5 times larger) or one <code>set</code> (O(1)), plus two assignments. <code>back</code> and <code>forward</code> do one <code>Math.max</code> or <code>Math.min</code> and one <code>get</code>, O(1) each. So 5000 calls cost a few thousand basic steps, whatever the step sizes.</p>
<p><b>Space.</b> O(v) for v visits: the list never shrinks, so dead pages stay stored until a later visit overwrites their slot. With at most 5000 calls that is at most 5001 references to strings of up to 20 characters. If memory mattered, <code>pages.subList(cur + 1, pages.size()).clear()</code> inside <code>visit</code> would delete them; that is still amortised O(1), because each page is deleted at most once.</p>`,
  traceNote: `<p>Watch the stored pages after <code>visit(trains.in)</code>: <code>fares.in</code> and <code>seats.in</code> are still in the list, but <code>last = 1</code> makes them dead, so <code>forward(3)</code> stops at <code>trains.in</code>.</p>`,
  wrong: [
    {
      id: "w1", label: "Appending a visit without cutting the forward pages", defect: "state-leak",
      find: "        cur++;\n        if (cur == pages.size()) pages.add(url);\n        else pages.set(cur, url);              // reuse a dead slot\n",
      replace: "        pages.add(url);                        // always appended at the end\n        cur = pages.size() - 1;\n",
      why: `<p>The new page goes to the end of the list, so the pages that were ahead of the current page stay in the history, now <i>behind</i> the new page. After home, a, b, back(1) and visit(c), the history should be home, a, c, but this version stores home, a, b, c, and <code>back(1)</code> from c returns b, a page the visit should have erased. The invariant says the live history is exactly <code>pages[0..last]</code>; here it contains pages the contract removed.</p>`,
      test: { ops: ["BrowserHistory", "visit", "visit", "back", "visit", "back"], a: [["home.in"], ["a.in"], ["b.in"], [1], ["c.in"], [1]], e: [null, null, null, "a.in", null, "a.in"] }
    },
    {
      id: "w2", label: "Clamping forward to the list size", defect: "invariant",
      find: "        cur = Math.min(last, cur + steps);     // stop at the newest live page",
      replace: "        cur = Math.min(pages.size() - 1, cur + steps);",
      why: `<p>The list keeps dead entries after <code>last</code>, so its size is not the end of the history. After home, a, b, back(2) and visit(c), the list is home, c, b with <code>last = 1</code>. <code>forward(1)</code> should stay on c, but this version moves to index 2 and returns b, which the visit erased. The two indexes exist precisely so that live and dead entries can be told apart.</p>`,
      test: { ops: ["BrowserHistory", "visit", "visit", "back", "visit", "forward"], a: [["home.in"], ["a.in"], ["b.in"], [2], ["c.in"], [1]], e: [null, null, null, "home.in", null, "c.in"] }
    },
    {
      id: "w3", label: "Going back without stopping at the homepage", defect: "edge-case",
      find: "        cur = Math.max(0, cur - steps);        // stop at the homepage",
      replace: "        cur = cur - steps;",
      why: `<p>The contract says a long <code>back</code> stops at the homepage. Without the clamp, <code>back(5)</code> from the second page sets <code>cur</code> to −4, and <code>pages.get(-4)</code> throws <code>IndexOutOfBoundsException</code>. Clamping at both ends is part of the invariant 0 ≤ <code>cur</code> ≤ <code>last</code>.</p>`,
      test: { ops: ["BrowserHistory", "visit", "back"], a: [["home.in"], ["a.in"], [5]], e: [null, null, "home.in"] }
    }
  ],
  variations: [
    `<p><b>Two stacks.</b> Keep the pages behind you on one <code>ArrayDeque</code> and the pages ahead on another. <code>visit</code> pushes the current page onto the back stack and clears the forward stack; each move pops from one stack and pushes onto the other, one page per step. Moves cost O(steps), which is fine with steps ≤ 100, and the code is short. The usual bug is forgetting to clear the forward stack on <code>visit</code>.</p>`,
    `<p><b>A doubly linked list of pages.</b> <code>visit</code> links a new node after the current one, which drops everything that followed; moves walk node by node in O(steps). Design Linked List (LeetCode 707) practises the same pointer work.</p>`,
    `<p><b>A capped history.</b> A Rail Saathi ticket kiosk that keeps only the last 50 pages can store them in a ring buffer: an array of 50 slots indexed by <code>position % 50</code>, with <code>cur</code>, <code>last</code> and the oldest live position counted from the first page ever opened. Every call stays O(1).</p>`,
    `<p><b>Product of the Last K Numbers (LeetCode 1352).</b> Another design that stores running data in a list and answers each query with index arithmetic instead of a loop.</p>`
  ],
  explain: `<p>"A browser history has three operations: visit, which erases the forward pages, and back and forward, which stop at the ends. I keep the pages in an ArrayList with two indexes: cur, the page I'm on, and last, the newest page forward can reach. The invariant is that pages zero to last is the live history and cur is between zero and last; anything after last is dead. On visit I move cur up by one, overwrite that slot or append if the list is that short, and set last to cur, which cuts off the forward pages without deleting anything. Back sets cur to the maximum of zero and cur minus steps, forward to the minimum of last and cur plus steps, and both return pages at cur. Every call is O(1), amortised for the append, and space is one entry per visit. I'd test a visit after going back, steps larger than the history in both directions, and visiting the same address twice. Two stacks would also work, at O(steps) per move."</p>`,
  followups: [
    { q: "How would you cap the memory if a user opens thousands of pages?", a: "Keep only the newest N pages in a ring buffer: store the page with absolute position p in slot p % N, and keep cur, last and the oldest live position as absolute counts. When a visit would exceed N live pages, move the oldest position up by one. Every call stays O(1) and memory is O(N)." },
    { q: "Two stacks or one list with two indexes: which would you choose?", a: "Both are correct. Two stacks are easy to explain but move one page per step, so a move is O(steps). The list makes every call O(1) and never copies a page. With steps ≤ 100 either passes; I'd pick the list and say why." }
  ],
  insight: {
    trigger: "A history with back and forward, where a new action erases everything ahead of the current position.",
    technique: "An ArrayList plus two indexes: the current position and the end of the live history; jump with Math.max and Math.min instead of walking.",
    invariant: "pages[0..last] is the live history and 0 ≤ cur ≤ last; entries after last are dead.",
    trap: "Appending on visit without cutting the forward pages, and clamping forward to the list size instead of to last."
  },
  related: ["P0146", "P0155", "P0707", "P1352"]
};
