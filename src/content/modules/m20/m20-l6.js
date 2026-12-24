// Lesson 20.6 · Graph modelling practice. Outputs were recorded with Java 21.0.13 from the files in
// practice/examples/m20-l6/. The trace inputs were checked with the graph/bellman-ford engine.
const CITY = ["Jaipur", "Ajmer", "Udaipur", "Ahmedabad"];
const LX = [20, 170, 320, 470];
const EVENTS = [["A 07:10", 20, 40], ["A 07:40", 20, 150], ["B 08:05", 220, 40], ["B 08:30", 220, 150], ["C 09:00", 420, 40], ["C 09:20", 420, 150]];

export default {
  id: "m20-l6",
  minutes: 60,
  label: "Core",
  prereqs: ["m20-l4", "m20-l5", "m18-l5"],
  isPattern: true,

  // ---------------------------------------------------------------- B4 lesson anatomy
  simple: `<p>Most graph problems never say "graph". They talk about trains, tickets, coupons, currencies or grid cells, and the real work is deciding what a vertex is, what an edge is and what each edge costs. Once the graph is right, the algorithm usually follows from the weights: BFS, 0-1 BFS, Dijkstra, Bellman–Ford, a topological order or a spanning tree. Most wrong answers come from a vertex that forgets something that matters, such as whether a coupon has already been used.</p>`,
  analogy: {
    text: `<p>A Rail Saathi planner drawing a route map for the control room decides three things before she draws a single route: what a dot means (a station, a platform, or "Pune with the coupon still unused"), what a line means (a train, a walk between platforms, a wait for the next service), and which number goes on each line (rupees, minutes, or 1 per ticket). Only then does she choose a method for reading the best routes off the map.</p>`,
    limit: `<p>Her map is drawn once and in full; a program usually never builds the whole graph, but generates the neighbours of a state at the moment it needs them, because state graphs can be far too big to store.</p>`
  },
  how: `<p><b>Four questions before any code.</b> (1) <i>What is a vertex?</i> A place, or a place plus exactly the facts that change what you may do next (lesson 18.5): coupons used, the line you are on, keys held, the time. Anything that does not change the future moves stays out, or the graph grows for nothing. (2) <i>What is an edge?</i> One move of the story: one-way or two-way, and what it costs. (3) <i>What is asked?</i> Reachability, the fewest moves, the least cost, an order, groups, or the cheapest network. (4) <i>What does the size allow?</i> Multiply the dimensions of the state and compare the product with the constraints (lesson 3.2). Then the weights choose the algorithm, using lesson 20.4's table.</p>
<p><b>Layers for a limited resource.</b> One coupon, k discounts, at most k stops: copy the graph once per amount used, with vertex (station, used) numbered <code>station + used · n</code>. A full-price move stays in its layer; using the resource moves up one layer. In <code>CouponFare.java</code> one half-price coupon gives 2n states and three state edges per leg, and Dijkstra finds ₹400 by halving the expensive direct train, while the tempting fix-up "take the cheapest route, then halve its dearest leg" gives ₹450. The layers cost a factor of k + 1 in vertices and edges.</p>
<p><b>Virtual vertices and reversed edges.</b> "The nearest of many depots" for every station: add one virtual source with a 0-cost edge to every depot and run a single search, instead of one search per station (multi-source BFS from lesson 18.3 is the unweighted case). "The cost from every station to one target" over one-way tracks: reverse every edge and search once from the target. <code>NearestDepot.java</code> does both: seven stations, two depots, one Dijkstra.</p>
<p><b>Products become sums.</b> Exchange rates and probabilities multiply along a route, and logarithms turn products into sums: maximising a product is minimising the sum of −log(factor). Factors of at most 1, such as probabilities, give weights of at least 0, so Dijkstra applies (Path with Maximum Probability, 1514, which can also keep the products and use a max-heap). Exchange rates can exceed 1, which gives negative weights, so Bellman–Ford is needed, and a loop of conversions whose rates multiply to more than 1 is a negative cycle: an arbitrage. <code>BestRate.java</code> finds the best rupee-to-euro chain, four conversions long, and then detects an arbitrage when one rate moves from 1.17 to 1.18. Compare doubles with a small tolerance.</p>
<p><b>Splitting a vertex.</b> When a cost or a limit belongs to passing <i>through</i> a vertex, give the vertex an "in" copy and an "out" copy joined by one edge that carries it. A halt charge paid at every intermediate station but not at the two ends becomes the edge v<sub>in</sub> → v<sub>out</sub> with the charge, every track u–v becomes u<sub>out</sub> → v<sub>in</sub> and v<sub>out</sub> → u<sub>in</sub>, and the search starts at s<sub>out</sub> and ends at t<sub>in</sub>. Vertex capacities in maximum-flow problems, which the Go deeper page of module 25 introduces, use the same trick.</p>
<p><b>Timetables.</b> A timetable is a graph of events. Each departure and each arrival at a station at a given minute is a vertex; a service is an edge from its departure event to its arrival event; waiting is an edge from each event to the next event at the same station. Every edge goes forward in time, so this <i>time-expanded</i> graph is a DAG, and sorting the events by time gives a topological order (lesson 20.2). A day with m services has at most 2m events, so the model is small even when it looks like a lot of clock time.</p>
<p><b>Grids, dependencies, networks.</b> A grid with costs is a graph whose vertices are cells; the cost of entering a cell sits on the edges into it, and the objective decides the combine step (a sum, or a maximum for "the largest single climb"). "Must happen before" is an order (lesson 20.1). "Connect everything as cheaply as possible" is a spanning tree (lesson 20.5).</p>`,
  diagrams: [
    {
      id: "coupon-layers", title: "Two layers for one coupon",
      alt: "The coupon network of the worked example drawn twice. The bottom layer is used equals 0, the top layer used equals 1, each with the cities Jaipur, Ajmer, Udaipur and Ahmedabad. Inside each layer the legs keep their full fares: Jaipur to Ajmer 300, Ajmer to Ahmedabad 300, Jaipur to Udaipur 450, Udaipur to Ahmedabad 350, and the direct Jaipur to Ahmedabad train 800. From every city in the bottom layer, the same legs also lead up into the top layer at half fare, which is what using the coupon means. The cheapest path from Jaipur in the bottom layer to either copy of Ahmedabad takes the direct train up a layer for 400.",
      svg: `<svg viewBox="0 0 620 305" xmlns="http://www.w3.org/2000/svg">
<text class="t-s" x="20" y="20">used = 1 (coupon spent)</text>
<text class="t-s" x="20" y="262">used = 0 (coupon in hand)</text>
${CITY.map((c, i) => `<rect class="${i === 3 ? "c-hl" : "c-box"}" x="${LX[i]}" y="30" width="120" height="34" rx="6"/><text class="t" x="${LX[i] + 60}" y="52" text-anchor="middle">${c}</text>`).join("")}
${CITY.map((c, i) => `<rect class="${i === 0 ? "c-hl" : "c-box"}" x="${LX[i]}" y="210" width="120" height="34" rx="6"/><text class="t" x="${LX[i] + 60}" y="232" text-anchor="middle">${c}</text>`).join("")}
<path class="ar-muted" d="M 140 47 L 168 47"/><path class="ar-muted" d="M 140 227 L 168 227"/>
<path class="ar" d="M 80 210 C 200 150, 420 110, 520 66"/>
<text class="t t-b" x="360" y="168" text-anchor="middle">800 / 2 = 400</text>
<path class="ar-muted" d="M 100 210 L 220 66"/><text class="t-s" x="60" y="150">300 / 2</text>
<text class="t-s" x="20" y="292">Grey: legs at full fare inside a layer (only the first is drawn); dark: the coupon leg that goes up a layer.</text>
</svg>`
    },
    {
      id: "time-expanded", title: "A timetable as a graph of events",
      alt: "Three stations A, B and C, each with two events drawn in time order from top to bottom: A at 07:10 and 07:40, B at 08:05 and 08:30, C at 09:00 and 09:20. Service edges run from a departure event to an arrival event: A 07:10 to B 08:05, B 08:30 to C 09:20, and A 07:40 to C 09:00. Wait edges run down each station's column from an earlier event to the next one: A 07:10 to A 07:40, B 08:05 to B 08:30, C 09:00 to C 09:20. Every edge goes forward in time, so the graph is a DAG, and sorting the events by time gives a topological order.",
      svg: `<svg viewBox="0 0 600 240" xmlns="http://www.w3.org/2000/svg">
${EVENTS.map(([n, x, y]) => `<rect class="c-box" x="${x}" y="${y}" width="130" height="34" rx="6"/><text class="t" x="${x + 65}" y="${y + 22}" text-anchor="middle">${n}</text>`).join("")}
<path class="ar" d="M 150 57 L 218 57"/><path class="ar" d="M 350 167 L 418 167"/><path class="ar" d="M 150 160 L 418 64"/>
<path class="ar-muted" d="M 85 74 L 85 148"/><path class="ar-muted" d="M 285 74 L 285 148"/><path class="ar-muted" d="M 485 74 L 485 148"/>
<text class="t-s" x="94" y="138">wait</text><text class="t-s" x="294" y="138">wait</text><text class="t-s" x="494" y="138">wait</text>
<text class="t-s" x="20" y="222">Services (dark) and waits (grey) all point forward in time: the event graph is a DAG.</text>
</svg>`
    }
  ],
  example: {
    title: "A coupon, the nearest depot, and the best exchange chain",
    tabs: [
      { label: "CouponFare.java", file: "practice/examples/m20-l6/CouponFare.java",
        output: "states: 8 (city, coupon used), state edges: 15\ncheapest with the coupon: 400\ncheapest without it: 600 (Jaipur -> Ajmer -> Ahmedabad)\ngreedy, halve the dearest leg of that route: 450\n" },
      { label: "NearestDepot.java", file: "practice/examples/m20-l6/NearestDepot.java",
        output: "Howrah      95 min to Barddhaman\nBandel      55 min to Barddhaman\nBarddhaman  0 min to Barddhaman\nKharagpur   0 min to Kharagpur\nAsansol     90 min to Barddhaman\nDurgapur    45 min to Barddhaman\nTatanagar   130 min to Kharagpur\n" },
      { label: "BestRate.java", file: "practice/examples/m20-l6/BestRate.java",
        output: "best INR -> EUR: 0.011099 per rupee via INR -> AED -> USD -> GBP -> EUR\ndirect chain INR -> USD -> EUR: 0.011052\nafter GBP -> EUR becomes 1.18:\nround 5 still improves: some loop of conversions multiplies money (arbitrage)\n" }
    ],
    note: `<p>Run each with <code>java --source 21 CouponFare.java</code>. <b>CouponFare</b> is the layered model: a passenger holds one coupon that halves one leg, so a state is (city, coupon used). The best plan uses the coupon on the ₹800 direct train, a route that the plain cheapest route never considers. <b>NearestDepot</b> reverses the one-way tracks of seven stations in West Bengal and Jharkhand and adds a virtual source joined to the depots at Barddhaman and Kharagpur, so one Dijkstra gives every station's travel time to its nearest depot; Tatanagar's only quick way to a depot runs to Kharagpur, because the track from Kharagpur to Tatanagar is one-way the other way. <b>BestRate</b> converts a booking paid in rupees through made-up exchange rates: it runs Bellman–Ford on weights −log(rate), rebuilds the best chain from the parents, and reports an arbitrage loop once one rate improves slightly.</p>`
  },
  tryIt: [
    { type: "predict", q: `<p>The coupon network of the worked example (Jaipur → Ajmer ₹300, Ajmer → Ahmedabad ₹300, Jaipur → Ahmedabad ₹800, Jaipur → Udaipur ₹450, Udaipur → Ahmedabad ₹350), but now the passenger holds two half-price coupons, at most one per leg. With three layers, what is the cheapest fare from Jaipur to Ahmedabad?</p>`,
      answer: "300", accept: ["300", "₹300", "rs 300", "rs. 300"],
      explain: `<p>With two coupons, both ₹300 legs can be halved: 150 + 150 = 300, cheaper than one coupon on the direct train (400) or two on the Udaipur route (225 + 175 = 400). The extra layer is what lets the search see this. <code>CouponPredict.java</code> prints <code>two coupons: 300</code>.</p>` },
    { type: "write", q: `<p>Model this statement as a graph and name the algorithm. "Every station charges a halt fee, paid at each station where the train stops on your journey except the first and the last. Segment fares are positive and segments run both ways. Find the cheapest journey from s to t." Write the vertices, the edges with their weights, where the search starts and ends, the algorithm and its cost for n stations and m segments.</p>`,
      answer: `Split every station v into v_in and v_out, with one edge v_in → v_out that costs v's halt fee. Each two-way segment u–v with fare f becomes two edges, u_out → v_in and v_out → u_in, each costing f. Start at s_out (no fee at the first station) and stop at t_in (no fee at the last). All weights are non-negative, so Dijkstra: 2n vertices and n + 2m edges, O((n + m) log n).`,
      explain: `<p>Check your model against three journeys: s to a neighbour t (pays only the fare, because the search ends at t_in), s → x → t (pays x's fee once, through x_in → x_out), and a journey that passes x twice (pays the fee twice, which is right because the train stopped twice). Adding the fee to every edge into v also works, but then you must subtract t's fee at the end; the split states the rule directly.</p>` },
    { type: "choose", q: `<p>Each connection in a route catches its next train with a known probability between 0 and 1, and the probabilities multiply. You want the route most likely to succeed from Bhopal to every other station. Which model and algorithm are right?</p>`,
      options: [
        { t: "Weights −log(p), which are all at least 0, and Dijkstra (or a max-heap on the product)", ok: true, why: "Multiplying probabilities is adding −log(p); every p ≤ 1 gives a non-negative weight, so extending a route never makes it better and Dijkstra's proof holds." },
        { t: "Weights −log(p) and Bellman–Ford, because logarithms can be negative", ok: false, why: "−log(p) is negative only for p > 1, which a probability never is; Bellman–Ford would be correct but needlessly O(V · E)." },
        { t: "Add up the probabilities and take the largest sum", ok: false, why: "Probabilities of successive connections multiply; a sum of 0.5 + 0.5 suggests certainty for a route that succeeds a quarter of the time." },
        { t: "BFS, choosing the route with the fewest connections", ok: false, why: "Fewer connections are not always more reliable: two connections of 0.95 beat one of 0.8." }
      ] }
  ],
  extraFiles: [
    { file: "practice/examples/m20-l6/CouponPredict.java", run: true, output: "two coupons: 300\n" }
  ],
  mistakes: [
    { mistake: `<p>A vertex that forgets something the future depends on, such as a visited flag per city in a "within k stops" search.</p>`,
      fix: `<p>A city reached cheaply with no stops left blocks a dearer arrival that could still travel on (P0787#w2). Put the resource in the state (city, stops used), or use Bellman–Ford rounds.</p>` },
    { mistake: `<p>Modelling the wrong objective: adding up costs when the statement asks for the largest single one.</p>`,
      fix: `<p>"The effort of a route is its largest climb" means the combine step is <code>Math.max</code>, not <code>+</code> (P1631#w1). Write the cost of one complete route in words before you write the relaxation.</p>` },
    { mistake: `<p>Getting a direction wrong: a line that runs both ways modelled as one-way, or one-way tracks searched forwards when the question is about reaching a target.</p>`,
      fix: `<p>Read whether each move can be reversed: hops along a line in only one direction lose every journey that rides backwards (RS18#w4). For "from everywhere to t", reverse the edges and search from t once.</p>` },
    { mistake: `<p>Fixing up an answer greedily instead of modelling the choice: "take the cheapest route, then apply the coupon to its dearest leg".</p>`,
      fix: `<p>The best use of the coupon can lie on a route that is not cheapest without it (₹400 against ₹450 in <code>CouponFare.java</code>). Put the decision into the state and let the search compare every option.</p>` },
    { mistake: `<p>Building the entire state graph in memory before searching.</p>`,
      fix: `<p>Layers, grids and event graphs can have millions of states with few edges each. Generate a state's neighbours when it is polled, with an int id such as <code>place * LAYERS + extra</code>, and keep only <code>dist</code> per state.</p>` }
  ],
  production: `<p>Journey planners are graph models first and algorithms second. OpenTripPlanner, an open-source multimodal trip planner, routes on streets with a generalised-cost A* and searches public transport with multi-criteria range-RAPTOR, an algorithm that works in rounds, one per additional vehicle boarded, much like Bellman–Ford's k rounds; the research literature compares time-expanded event graphs, like the one in this lesson, with time-dependent graphs in which an edge's cost depends on when you reach it. Currency and payment systems use the products-to-sums model: a negative cycle in −log(rate) weights is an arbitrage, the textbook application of Bellman–Ford's detection. Layered states appear wherever a resource is limited, from "at most two transfers" filters in travel search to fuel or battery levels in vehicle routing, where a state is a place plus the charge left. In Rail Saathi, fare searches with coupons, the nearest maintenance depot for every station and the booking currency conversions in the worked example are three models of one network.</p>`,
  deeper: `<p><b>Difference constraints.</b> A system of constraints x<sub>j</sub> − x<sub>i</sub> ≤ c, such as "the Pune train must leave at most 20 minutes after the Mumbai train arrives", is a graph: an edge i → j with weight c for each constraint, plus a virtual source with 0-edges to every variable. Bellman–Ford then either returns distances that satisfy every constraint or finds a negative cycle, which proves the constraints contradict each other.</p>
<p><b>Implication graphs.</b> Boolean choices with "if a then b" rules become a directed graph on literals; 2-SAT (CSES 1684 Giant Pizza) is solvable exactly when no variable shares a strongly connected component with its negation (lesson 25.2).</p>
<p><b>Keeping state graphs small.</b> Dominance pruning: if two states share a place and one has spent less and kept more of every resource, the other can be dropped. Bidirectional search and A* shrink the explored part of huge implicit graphs, such as puzzle states.</p>
<p><b>Time-expanded or time-dependent.</b> A time-expanded graph has a vertex per event and constant edge costs, so ordinary algorithms run on it unchanged, at the price of size. A time-dependent graph keeps one vertex per station and gives each edge a cost that depends on the arrival time; Dijkstra still works there when arriving earlier never makes you arrive later at the other end (the FIFO property), which holds for timetables where you may wait.</p>
<p><b>Precision.</b> −log weights are doubles, so equal routes can differ in the last bits. Compare with a tolerance (<code>BestRate.java</code> uses 10⁻¹²), or keep products and a max-heap when all factors are at most 1, which avoids logarithms entirely.</p>`,
  interview: {
    answer: `<p>"Before choosing an algorithm I decide what a vertex is, what an edge is and what it costs. Here the passenger has one discount coupon, and the cost of the next leg depends on whether it's still unused, so a station alone isn't a state: I'd use (station, couponUsed), two copies of the graph. A leg at full fare stays in its layer, and using the coupon is an edge from layer zero to layer one at half fare. Every journey maps to exactly one path with the same cost and back again, so the cheapest path to either copy of the target is the answer. The weights are non-negative, so Dijkstra on 2n states and 3m edges, O((n + m) log n). The greedy shortcut, taking the cheapest route and halving its dearest leg, is wrong: the best place for the coupon can be on a route that isn't cheapest without it. The same checklist covers the other models: a virtual source for 'nearest of many', reversed edges for 'to one target', minus log for products, and events for a timetable."</p>`,
    followups: [
      { q: "What if the passenger had k coupons, with k up to 10?", a: "k + 1 layers, with state id station + used · n: (k + 1) · n vertices and about (2k + 1) · m edges, so Dijkstra costs O(k (n + m) log(kn)). For k much larger than the number of legs in any route, cap k at that number." },
      { q: "How do you convince yourself that a model is right before coding?", a: "Check the correspondence both ways on tiny cases: every valid journey in the story is a path with the same cost, and every path in the graph is a valid journey. Then trace two or three edge cases by hand: start equals target, a journey that uses the special edge first, and one that never uses it." }
    ]
  },
  recall: {
    line: "Vertex = place + exactly what changes the future; edge = one move with its cost; then weights choose the algorithm. Moves: layers for limited resources, a virtual source for many starts, reversed edges for one target, −log for products, in/out copies for costs through a vertex, events for timetables.",
    cards: [
      { front: "Which cue says that a place alone is not a state?", back: "The cost or legality of the next move depends on the past: a coupon used, the line you are on, stops or keys left, the time. Add exactly that to the vertex." },
      { front: "How do you model \"one half-price coupon\" for Dijkstra?", back: "Two layers: state (city, used) = city + used · n. Full-fare legs stay in their layer; the coupon leg goes from layer 0 to layer 1 at half fare. Answer: the best of t's two copies." },
      { front: "Products of rates or probabilities: which weights, and which algorithm?", back: "w = −log(factor). Factors ≤ 1 give w ≥ 0: Dijkstra. Factors that can exceed 1 give negative w: Bellman–Ford, and a negative cycle is an arbitrage loop." },
      { front: "Cost of a layered model with k + 1 layers?", back: "(k + 1) · V vertices and about (2k + 1) · E edges for one-way edges, so Dijkstra costs O(k (V + E) log(kV)). Generate state neighbours on the fly rather than storing them." }
    ]
  },
  references: [
    { title: "CP-Algorithms: Finding a negative cycle in the graph (arbitrage and Bellman–Ford)", url: "https://cp-algorithms.com/graph/finding-negative-cycle-in-graph.html" },
    { title: "USACO Guide: Shortest Paths with Non-Negative Edge Weights", url: "https://usaco.guide/gold/shortest-paths" },
    { title: "OpenTripPlanner documentation: OTP1 and OTP2 compared (street and transit routing algorithms)", url: "https://docs.opentripplanner.org/en/latest/Version-Comparison/" }
  ],
  quick: [
    { type: "single", q: "A delivery robot moves on a grid and may break through at most 3 walls. What should a vertex of its search graph be?",
      options: [
        { t: "(row, column, walls broken so far)", ok: true, why: "Two visits to one cell with different walls left have different futures, so the count belongs in the state: R · C · 4 vertices." },
        { t: "(row, column)", ok: false, why: "A visit with no walls left would block a later visit that could still break through (the P0787#w2 mistake in a grid)." },
        { t: "(row, column, the direction it came from)", ok: false, why: "Direction does not change which moves are allowed here; it multiplies the states by 4 for nothing and still forgets the walls." },
        { t: "(walls broken so far) only", ok: false, why: "The position decides the next moves; without it the search cannot tell where the robot is." }
      ] },
    { type: "short", q: "For every one of 10⁵ stations you need the time to its nearest hospital among 50, over two-way tracks with positive times. How many Dijkstra runs does the virtual-source model need? (a number)",
      answers: ["1", "one"], why: "One virtual source joined to all 50 hospitals by 0-minute edges; a single run gives every station's distance to its nearest hospital." },
    { type: "single", q: "Exchange rates multiply, and some rates are above 1. You model them with weights −log(rate). Why is Dijkstra not safe?",
      options: [
        { t: "A rate above 1 gives a negative weight, and Dijkstra's greedy proof needs non-negative weights", ok: true, why: "−log(1.2) ≈ −0.18. Bellman–Ford handles it and also reports arbitrage as a negative cycle." },
        { t: "Logarithms of doubles are too slow for a priority queue", ok: false, why: "Math.log is fast; the problem is the sign of the weights, not the speed." },
        { t: "Dijkstra cannot use double distances", ok: false, why: "It can, with Comparator.comparingDouble; it needs non-negative weights, not integers." },
        { t: "The graph of currencies is complete, so Dijkstra would be O(V³)", ok: false, why: "Density changes the cost, not the correctness; a complete graph costs O(V² log V) with a heap." }
      ] }
  ],

  // ---------------------------------------------------------------- A6 pattern-lesson points
  cues: {
    when: [
      "Places and moves with costs in a story that never says \"graph\": trains, tickets, cells, currencies, tasks",
      "The cost or legality of the next move depends on the past: a coupon, the current line, stops or keys left",
      "\"Nearest of many\" sources or targets, or \"from every station to one destination\" over one-way edges",
      "Factors that multiply along a route: probabilities, exchange rates, reliabilities",
      "A cost charged for passing through a place, or a timetable of timed services"
    ],
    not: [
      "Not when nothing moves between places: choosing a subset under a budget is a knapsack DP (lesson 22.4)",
      "Not when the state would have to remember the whole path (all cities visited) and n is large: that is exponential; look for bitmask DP with small n (lesson 23.5) or another idea",
      "Not when the question is only about groups that share something, with no costs: union-find or BFS on the derived links is enough (module 19)"
    ]
  },
  idea: "Make the vertex everything that decides the future (the place plus the facts that change the next moves), make every move an edge with its cost, add virtual or reversed parts when they simplify the question, and let the weights choose the algorithm.",
  invariant: "// a state holds every fact that changes the moves that follow, and nothing else;\n// every move of the story is exactly one edge, with exactly that move's cost",
  correctness: `<p><b>When a model is correct.</b> Show a cost-preserving correspondence in both directions: every valid journey of the story maps to a path in the graph with the same cost, and every path from a start vertex to a goal vertex maps back to a valid journey with the same cost. Then the cheapest path is the cheapest journey, and the algorithm's own proof (Dijkstra's, Bellman–Ford's, the DAG DP's) finishes the argument.</p>
<p><b>Layers.</b> A journey that uses the coupon on leg i maps to the path that follows legs 1 to i − 1 in layer 0, takes the half-fare edge of leg i up to layer 1, and stays in layer 1; a journey without the coupon stays in layer 0. Conversely, edges never go down a layer and there are two layers, so any path uses at most one half-fare edge, and that is where the coupon is used. Costs match edge by edge.</p>
<p><b>Virtual source and reversal.</b> A path from the virtual source starts with one 0-edge to some depot d and continues as a path from d in the reversed graph, which is a route from the station to d over the original tracks with the same cost. So the distance from the virtual source to a station is the minimum over all depots of that station's distance to the depot.</p>
<p><b>Logarithms.</b> −log is strictly decreasing, so a product of factors is largest exactly when the sum of their −log values is smallest; and the product of a loop exceeds 1 exactly when the loop's −log sum is negative, which makes an arbitrage a negative cycle.</p>`,
  cost: `<p>The cost of a model is the cost of the algorithm on V′ vertices and E′ edges, so count them first. <b>Layers:</b> k + 1 copies give V′ = (k + 1) V, and for one-way legs E′ = (k + 1) E full-fare edges plus k E resource edges; Dijkstra costs O((V′ + E′) log V′). <b>Virtual source:</b> one vertex and as many 0-edges as sources: O(V + E) extra, and one run instead of V. <b>Reversal:</b> one O(V + E) pass to build reversed adjacency lists. <b>Splitting:</b> 2V vertices and E + V edges, a constant factor. <b>Time-expanded timetable:</b> at most 2m events for m services, plus m service edges and at most 2m wait edges, so O(m log m) to sort the events and O(m) for a DP in time order. <b>Implicit graphs:</b> generating neighbours on the fly needs only the <code>dist</code> array, 8 bytes per state for <code>long</code>; storing edges as <code>ArrayList</code>s of <code>int[]</code> costs tens of bytes per edge, which decides whether 10⁷ states fit in memory.</p>`,
  template: {
    file: "practice/templates/m20-l6.java",
    varies: `<p>What varies between problems: the <b>state encoding</b> (<code>place * LAYERS + extra</code>, or a record key in a <code>HashMap</code> when states are sparse); the <b>moves</b> generated from a state, and their costs; the <b>helper parts</b> (a virtual source, reversed edges, in and out copies); the <b>weights</b>, which then choose the algorithm (BFS, 0-1 BFS, Dijkstra, Bellman–Ford, DAG DP); and the <b>answer</b>, often the best over several goal states, such as every layer's copy of the target.</p>`
  },
  trace: {
    widget: "graph", engine: "bellman-ford",
    input: { n: 4, edges: [[0, 1, 6], [1, 3, 2], [0, 2, 3], [2, 1, -2], [2, 3, 7]], source: 0, rounds: 4 },
    intro: `<p>A model first. Rail Saathi's partner scheme gives cashback on some legs, so a leg's net cost is its fare minus the cashback: the leg from station 2 to station 1 pays back ₹2 more than it costs, a weight of −2. Vertices are stations, edges are one-way legs, weights are net costs in hundreds of rupees, and one weight is negative, so the table of lesson 20.4 says Bellman–Ford. Run n = 4 rounds from station 0. Predict, for each edge in each round, whether <code>next[v]</code> improves, and whether each round changed anything. A round that changes nothing ends the search early, and it also proves that no loop of legs pays you money.</p>`,
    second: { input: { n: 4, edges: [[0, 1, 3], [1, 2, 2], [2, 3, -4], [3, 1, 1]], source: 0, rounds: 4 },
      columns: ["round", "dist", "changed"],
      intro: `<p>Now a scheme with a flaw, traced by hand without the visualiser: the legs 1 → 2 → 3 → 1 cost 2 − 4 + 1 = −1 in total. Run the 4 rounds from station 0 and fill one row at the start and at the end of each round, with the distances (write Long.MAX_VALUE for "not reached") and whether the round changed anything. Four stations need at most 3 rounds when no loop pays; what does round 4 tell you here?</p>` }
  },
  completion: {
    type: "parsons",
    title: "Build the two-layer coupon graph: put the lines in order and indent them",
    lines: [
      { code: "List<List<int[]>> adj = new ArrayList<>();", indent: 0 },
      { code: "for (int i = 0; i < 2 * n; i++) adj.add(new ArrayList<>());", indent: 0 },
      { code: "for (int[] l : legs) {", indent: 0 },
      { code: "adj.get(l[0]).add(new int[]{l[1], l[2]});", indent: 1 },
      { code: "adj.get(l[0] + n).add(new int[]{l[1] + n, l[2]});", indent: 1 },
      { code: "adj.get(l[0]).add(new int[]{l[1] + n, l[2] / 2});", indent: 1 },
      { code: "}", indent: 0 },
      { code: "long[] dist = dijkstra(adj, src);", indent: 0 },
      { code: "long best = Math.min(dist[dst], dist[dst + n]);", indent: 0 }
    ],
    distractors: [
      { code: "adj.get(l[0] + n).add(new int[]{l[1], l[2] / 2});", indent: 1, defect: "invariant", why: "This edge goes down from layer 1 to layer 0 at half fare, so a coupon could be used again and again: the layers no longer count the coupon." },
      { code: "for (int i = 0; i < n; i++) adj.add(new ArrayList<>());", indent: 0, defect: "off-by-one", why: "The states of layer 1 are numbered n to 2n − 1, so adj.get(l[0] + n) throws IndexOutOfBoundsException." },
      { code: "long best = dist[dst + n];", indent: 0, defect: "edge-case", why: "The cheapest journey may not use the coupon at all, and then it ends in layer 0; take the best of both copies of the target." }
    ]
  },
  ladder: {
    warmup: ["P1514"],
    core: ["RS18", "RS19"],
    stretch: ["P0399", "P1368"],
    disguised: ["P0909"],
    deeper: [
      { title: "CSES 1195 Flight Discount (one half-price coupon: two layers)", url: "https://cses.fi/problemset/task/1195" },
      { title: "CSES 1194 Monsters (two searches on one grid: the monsters' times, then yours)", url: "https://cses.fi/problemset/task/1194" },
      { title: "CSES 1684 Giant Pizza (an implication graph for 2-SAT)", url: "https://cses.fi/problemset/task/1684" }
    ]
  },
  bugs: [{ ref: "P0787#w2" }, { ref: "P1631#w1" }, { ref: "P2290#w1" }],
  whatIf: [
    { q: "What if the passenger has k coupons instead of one?", a: "k + 1 layers, state id station + used · n, and the answer is the best over all k + 1 copies of the target. The cost grows linearly in k; cap k at the number of legs a route can have." },
    { q: "What if the halt fee depends on which train you arrive by and which you leave by?", a: "A single in/out split is no longer enough: the state must remember the arriving train, so vertices become (station, train) pairs, with transfer edges between the trains at a station carrying the fee." },
    { q: "What if some exchange rate changes every minute?", a: "Rerunning Bellman–Ford each time costs O(V · E). With few currencies (V ≤ 50), Floyd–Warshall on −log weights after each change is simple and also checks every d[i][i] for arbitrage." },
    { q: "What if the state would need the set of stations already visited?", a: "Then the number of states is n · 2ⁿ: fine for n ≤ 16 or so with bitmask DP (lesson 23.5), hopeless for n = 100. Look for a different model, or for a reason the order of visits does not matter." }
  ],
  contrast: {
    pattern: "state-bfs",
    text: `<p><b>Graph modelling or BFS over states?</b> Lesson 18.5's BFS over states is one modelling move: a vertex is a place plus extra facts, and every move costs the same. This lesson adds the weights and the other moves: layers whose edges cost money, virtual vertices, reversed edges, logarithms, split vertices and event graphs. The cue that separates them is the cost of a move. If every move counts 1 (fewest moves, fewest steps), the state graph needs BFS; if moves cost different non-negative amounts, the same states need Dijkstra; if some costs are negative, Bellman–Ford. Choosing the state is the same skill in both; the weights decide the search.</p>`
  }
};
