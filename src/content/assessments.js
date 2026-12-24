// assessments.js · COURSE.assessments: the final OA simulation of Module 28 and the held-back OA pool.
// Shape: docs/DATA.md "src/content/assessments.js"; conditions: brief A10 and interview.js oaRules.
// The final OA runs in the HackerRank style (standard input, hidden edge-case and performance tests,
// partial credit, plain mode) for 90 minutes on three judge-style problems that no lesson, practice
// set, ladder or mock uses: two held-back Rail Saathi originals (RS35 Signal Grid, BFS over cell and
// keys; RS36 Fare War, interval game DP) and CSES 1619 Restaurant Customers (a sweep over events).
// The held-back pool feeds the weekly OA simulations first and is never shown anywhere else.
export default {
  finalOA: { id: "m28-oa", format: "hackerrank", problems: ["RS35", "RS36", "CSES1619"], minutes: 90 },
  heldBack: ["RS31", "RS32", "RS33", "RS34", "CSES1084", "CSES1633", "CSES1666"]
};
