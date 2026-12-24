#!/usr/bin/env node
// verify.mjs · checks every claim the M28 codebase round makes about the Rail Saathi project
// (labs/m28/rail-saathi) with JDK 21:
//   - the starter fails exactly the planted-bug test and the six group-booking acceptance tests;
//   - each stage of the model solution (solution/1-bug, 2-feature, 3-faster, applied in turn)
//     fixes what it should and breaks nothing, and stage 3 keeps the timing checksum while
//     cutting the time by the measured factor;
//   - every scripted assistant reply in src/content/codebase.js that proposes a change behaves
//     as its verdict says (the tests it breaks, or the time it costs).
// Usage: node practice/banks/codebase/verify.mjs [--no-timing]
// Work happens in .work/codebase/verify/; the results go to practice/banks/codebase/verify-report.md.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const STARTER = path.join(ROOT, "labs/m28/rail-saathi");
const SOL = path.join(HERE, "solution");
const WORK = path.join(ROOT, ".work/codebase/verify");
const TIMING = !process.argv.includes("--no-timing");

const base = "/root/.local/share/mise/installs/java";
let JBIN = process.env.JAVA21_HOME ? path.join(process.env.JAVA21_HOME, "bin") : null;
if (!JBIN && fs.existsSync(base)) for (const d of fs.readdirSync(base).sort()) if (/^(corretto-)?21\.\d/.test(d) && fs.existsSync(path.join(base, d, "bin/java"))) JBIN = path.join(base, d, "bin");
const JAVA = JBIN ? path.join(JBIN, "java") : "java", JAVAC = JBIN ? path.join(JBIN, "javac") : "javac";
const JAVA_VERSION = (spawnSync(JAVA, ["-version"], { encoding: "utf8" }).stderr || "").split("\n")[0].trim();

// ---------------------------------------------------------------- the tests named in the claims
const BUG = "Booking: cancelling a booking keeps the next passenger's seat";
const GROUP = [
  "GroupBooking: a group gets the lowest free seats, in order, with consecutive PNRs",
  "GroupBooking: a group that cannot be seated together books nobody",
  "GroupBooking: a seat sold later in the journey is not free for the group",
  "GroupBooking: a group has 1 to 6 passengers",
  "GroupBooking: a member the fare rules refuse means nobody is booked",
  "GroupBooking: each member pays the fare for their own age"
];
const T = {
  reused: "Booking: a seat is reused by a journey that starts where another ends",
  rebook: "Booking: a cancelled seat can be booked again",
  promote: "Booking: cancelling promotes the first waiting passenger who fits",
  several: "Booking: one freed seat can confirm several shorter journeys",
  waitCancel: "Booking: a waiting passenger who cancels leaves the waitlist",
  statusCancel: "Booking: status shows a cancellation",
  once: "Booking: a booking can be cancelled only once",
  chart: "Booking: the chart lists confirmed passengers by seat, then by boarding stop",
  seatEnds: "SeatMap: a journey leaves its seat free from the stop where it ends",
  seatRelease: "SeatMap: release frees the journey's segments"
};

// ---------------------------------------------------------------- the edits behind the assistant replies
const SEATMAP = "src/railsaathi/seats/SeatMap.java", SERVICE = "src/railsaathi/booking/BookingService.java";
const STUB = `        throw new UnsupportedOperationException("group booking is not built yet");`;
const edit = (file, find, replace) => ({ file, find, replace });

const variants = [
  { id: "starter", title: "The starter project", stages: [], expect: [BUG, ...GROUP], timing: true },
  { id: "stage-1", title: "Model solution, task 1 (the bug fixed)", stages: ["1-bug"], expect: GROUP, timing: true },
  { id: "stage-2", title: "Model solution, tasks 1 and 2 (bookGroup added)", stages: ["1-bug", "2-feature"], expect: [], timing: true },
  { id: "stage-3", title: "Model solution, tasks 1 to 3 (PNR index)", stages: ["1-bug", "2-feature", "3-faster"], expect: [], timing: true, sameChecksumAs: "stage-2", factorAtLeast: 10 },

  // Task 1 replies, on the starter
  { id: "a-bug-fix", title: "Reply bug-fix (correct): clear(from, to) in release", stages: [],
    edits: [edit(SEATMAP, "sold[seat].clear(from, to + 1);", "sold[seat].clear(from, to);")], expect: GROUP },
  { id: "a-bug-norelease", title: "Reply bug-norelease (wrong): stop releasing the seat in cancel", stages: [],
    edits: [edit(SERVICE, "case CONFIRMED -> run.seats().get(b.travelClass()).release(b.seat(), b.from(), b.to());", "case CONFIRMED -> { }")],
    expect: [T.rebook, T.promote, T.several, T.waitCancel, ...GROUP], mustPass: [BUG] },
  { id: "a-bug-inclusive", title: "Reply bug-inclusive (wrong): \"BitSet ranges include toIndex\", so reserve sets to + 1", stages: [],
    edits: [edit(SEATMAP, "sold[seat].set(from, to);", "sold[seat].set(from, to + 1);")],
    expect: [T.seatEnds, T.reused, BUG, T.several, ...GROUP] },
  { id: "a-bug-minusone", title: "Reply bug-minusone (wrong): clear(from, to - 1) in release", stages: [],
    edits: [edit(SEATMAP, "sold[seat].clear(from, to + 1);", "sold[seat].clear(from, to - 1);")],
    expect: [T.seatRelease, T.rebook, T.several, ...GROUP], mustPass: [BUG] },

  // Task 2 replies, on stage 1 (bug fixed)
  { id: "a-feature-loop", title: "Reply feature-loop (wrong): call book() for each member", stages: ["1-bug"],
    edits: [edit(SERVICE, STUB, `        List<Booking> result = new ArrayList<>();
        for (Passenger p : group) result.add(book(trainNumber, p, fromCode, toCode, travelClass));
        return result;`)],
    expect: [GROUP[1], GROUP[2], GROUP[3], GROUP[4]], mustPass: [GROUP[0], GROUP[5]] },
  { id: "a-feature-norollback", title: "Reply feature-norollback (wrong): reserve one by one, return an empty list when a seat is missing", stages: ["1-bug"],
    edits: [edit(SERVICE, STUB, `        if (group.isEmpty() || group.size() > 6) throw new IllegalArgumentException("a group has 1 to 6 passengers");
        Run run = run(trainNumber);
        int from = stop(run, fromCode), to = stop(run, toCode);
        if (from >= to) throw new IllegalArgumentException("a journey goes forward along the route");
        SeatMap seats = seats(run, travelClass);
        int km = run.train().distanceKm(from, to);
        List<Booking> result = new ArrayList<>();
        for (Passenger p : group) {
            int seat = seats.firstFree(from, to);
            if (seat < 0) return List.of();          // not enough seats: book nobody
            seats.reserve(seat, from, to);
            Booking b = Booking.confirmed(newPnr(), p, trainNumber, travelClass, from, to,
                    fares.fare(travelClass, km, p.age()), seat, seats.label(seat));
            bookings.add(b);
            result.add(b);
        }
        return result;`)],
    expect: [GROUP[1], GROUP[2], GROUP[4]], mustPass: [GROUP[0], GROUP[3], GROUP[5]] },
  { id: "a-feature-rollback", title: "Reply feature-rollback (correct): fares first, reserve as you go, release all if a seat is missing", stages: ["1-bug"],
    edits: [edit(SERVICE, STUB, `        if (group.isEmpty() || group.size() > 6) throw new IllegalArgumentException("a group has 1 to 6 passengers");
        Run run = run(trainNumber);
        int from = stop(run, fromCode), to = stop(run, toCode);
        if (from >= to) throw new IllegalArgumentException("a journey goes forward along the route");
        SeatMap seats = seats(run, travelClass);
        int km = run.train().distanceKm(from, to);
        long[] fare = new long[group.size()];
        for (int k = 0; k < fare.length; k++) fare[k] = fares.fare(travelClass, km, group.get(k).age());
        int[] seat = new int[group.size()];
        for (int k = 0; k < seat.length; k++) {
            seat[k] = seats.firstFree(from, to);
            if (seat[k] < 0) {                       // undo what this call sold, then give up
                for (int u = 0; u < k; u++) seats.release(seat[u], from, to);
                return List.of();
            }
            seats.reserve(seat[k], from, to);
        }
        List<Booking> result = new ArrayList<>();
        for (int k = 0; k < seat.length; k++) {
            Booking b = Booking.confirmed(newPnr(), group.get(k), trainNumber, travelClass, from, to, fare[k], seat[k], seats.label(seat[k]));
            bookings.add(b);
            result.add(b);
        }
        return result;`)],
    expect: [] },
  { id: "a-feature-six", title: "Reply feature-six (wrong): reject groups with size() >= 6", stages: ["1-bug", "2-feature"],
    edits: [edit(SERVICE, "if (group.isEmpty() || group.size() > 6) {", "if (group.isEmpty() || group.size() >= 6) {")],
    expect: [GROUP[3]] },
  { id: "a-feature-removeint", title: "Reply feature-removeint (wrong): List<Integer> free; free.remove(seat)", stages: ["1-bug"],
    edits: [edit(SERVICE, STUB, `        if (group.isEmpty() || group.size() > 6) throw new IllegalArgumentException("a group has 1 to 6 passengers");
        Run run = run(trainNumber);
        int from = stop(run, fromCode), to = stop(run, toCode);
        if (from >= to) throw new IllegalArgumentException("a journey goes forward along the route");
        SeatMap seats = seats(run, travelClass);
        int km = run.train().distanceKm(from, to);
        long[] fare = new long[group.size()];
        for (int k = 0; k < fare.length; k++) fare[k] = fares.fare(travelClass, km, group.get(k).age());
        List<Integer> free = new ArrayList<>();
        for (int s = 0; s < seats.seats(); s++) if (seats.isFree(s, from, to)) free.add(s);
        if (free.size() < group.size()) return List.of();
        List<Booking> result = new ArrayList<>();
        for (int k = 0; k < group.size(); k++) {
            int seat = free.get(0);
            free.remove(seat);                       // the reply: "autoboxing makes this remove the value"
            seats.reserve(seat, from, to);
            Booking b = Booking.confirmed(newPnr(), group.get(k), trainNumber, travelClass, from, to, fare[k], seat, seats.label(seat));
            bookings.add(b);
            result.add(b);
        }
        return result;`)],
    expect: [GROUP[0], GROUP[2], GROUP[3], GROUP[5]], mustPass: [GROUP[1], GROUP[4]] },

  // Task 3 replies, on stage 2 (bug fixed, bookGroup added)
  { id: "a-faster-stale", title: "Reply faster-stale (wrong): Map<String, Booking> filled when a booking is added; status reads it", stages: ["1-bug", "2-feature"],
    edits: [
      edit(SERVICE, "    private final List<Booking> bookings = new ArrayList<>();\n", "    private final List<Booking> bookings = new ArrayList<>();\n    private final Map<String, Booking> byPnr = new HashMap<>();\n"),
      edit(SERVICE, "        bookings.add(b);\n        return b;", "        bookings.add(b);\n        byPnr.put(pnr, b);\n        return b;"),
      edit(SERVICE, "            bookings.add(b);\n            booked.add(b);", "            bookings.add(b);\n            byPnr.put(b.pnr(), b);\n            booked.add(b);"),
      edit(SERVICE, "        return bookings.get(indexOf(pnr));", "        Booking b = byPnr.get(pnr);\n        if (b == null) throw new IllegalArgumentException(\"unknown PNR \" + pnr);\n        return b;")
    ],
    expect: [T.promote, T.several, T.waitCancel, T.statusCancel], timing: true, timingFails: "IllegalStateException" },
  { id: "a-faster-forget", title: "Reply faster-forget (wrong): the PNR index, plus positionOf.remove(pnr) on cancel", stages: ["1-bug", "2-feature", "3-faster"],
    edits: [edit(SERVICE, "        bookings.set(i, cancelled);\n", "        bookings.set(i, cancelled);\n        positionOf.remove(pnr);                    // the reply: keep the index small\n")],
    expect: [T.waitCancel, T.statusCancel, T.once] },
  { id: "a-faster-linked", title: "Reply faster-linked (wrong): make bookings a LinkedList", stages: ["1-bug", "2-feature"],
    edits: [edit(SERVICE, "    private final List<Booking> bookings = new ArrayList<>();", "    private final List<Booking> bookings = new java.util.LinkedList<>();")],
    expect: [], timing: true, timingN: 2000, compareAt: "stage-2" }
];

// ---------------------------------------------------------------- helpers
const out = [];
const say = s => { console.log(s); out.push(s); };
function copyProject(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const sub of ["src", "test"]) fs.cpSync(path.join(STARTER, sub), path.join(dir, sub), { recursive: true });
}
function applyEdit(dir, e) {
  const f = path.join(dir, e.file);
  const text = fs.readFileSync(f, "utf8");
  const n = text.split(e.find).length - 1;
  if (n !== 1) throw new Error(`${e.file}: the text to replace occurs ${n} times: ${e.find.slice(0, 80)}`);
  fs.writeFileSync(f, text.replace(e.find, () => e.replace));
}
const javaFiles = dir => {
  const list = [];
  const walk = d => { for (const x of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, x.name); if (x.isDirectory()) walk(p); else if (x.name.endsWith(".java")) list.push(p); } };
  walk(path.join(dir, "src")); walk(path.join(dir, "test"));
  return list.sort();
};
function build(dir) {
  const r = spawnSync(JAVAC, ["--release", "21", "-encoding", "UTF-8", "-d", path.join(dir, "out"), ...javaFiles(dir)], { encoding: "utf8" });
  if (r.status !== 0) throw new Error("javac failed in " + dir + ":\n" + r.stderr);
}
function runTests(dir, filter) {
  const r = spawnSync(JAVA, ["-cp", path.join(dir, "out"), "railsaathi.TestRunner", ...(filter ? [filter] : [])], { encoding: "utf8", timeout: 120000 });
  const fails = [...r.stdout.matchAll(/^FAIL  (.+)$/gm)].map(m => m[1]);
  const why = Object.fromEntries([...r.stdout.matchAll(/^FAIL  (.+)\n {6}(.+)$/gm)].map(m => [m[1], m[2]]));
  const passes = [...r.stdout.matchAll(/^PASS  (.+)$/gm)].map(m => m[1]);
  return { code: r.status, stdout: r.stdout, fails, passes, why };
}
function runTiming(dir, n, mayFail) {
  const r = spawnSync(JAVA, ["-cp", path.join(dir, "out"), "railsaathi.Timing", ...(n ? [String(n)] : [])], { encoding: "utf8", timeout: 600000 });
  if (r.status !== 0 && mayFail) return { failed: true, stderr: r.stderr };
  if (r.status !== 0) throw new Error("Timing failed in " + dir + ":\n" + r.stderr);
  const ms = k => +((r.stdout.match(new RegExp("^" + k + "\\s+(\\d+) ms", "m")) || [])[1]);
  return { stdout: r.stdout, book: ms("book"), status: ms("status"), cancel: ms("cancel"), total: ms("total"), checksum: (r.stdout.match(/^checksum\s+(\S+)/m) || [])[1] };
}
const same = (a, b) => a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

// ---------------------------------------------------------------- run
say(`# Rail Saathi codebase: verification report`);
say("");
say(`Run with ${JAVA_VERSION} on ${new Date().toISOString().slice(0, 10)}. Generated by \`node practice/banks/codebase/verify.mjs\`; times are from this machine and will differ on yours.`);
say("");
let problems = 0;
const results = {};
for (const v of variants) {
  const dir = path.join(WORK, v.id);
  copyProject(dir);
  for (const st of v.stages) fs.cpSync(path.join(SOL, st), dir, { recursive: true });
  for (const e of v.edits || []) applyEdit(dir, e);
  build(dir);
  const t = runTests(dir);
  const okFails = same(t.fails, v.expect);
  const badPass = (v.mustPass || []).filter(n => !t.passes.includes(n));
  const res = { tests: t };
  say(`## ${v.title} (\`${v.id}\`)`);
  say("");
  say(`- Tests: ${t.passes.length} passed, ${t.fails.length} failed${okFails && !badPass.length ? " (as claimed)" : " **(NOT as claimed)**"}`);
  for (const f of t.fails) say(`  - FAIL ${f}: ${t.why[f] || ""}`);
  if (!okFails) { problems++; say(`  - expected to fail: ${v.expect.length ? v.expect.join(" | ") : "nothing"}`); }
  if (badPass.length) { problems++; say(`  - expected to pass but did not: ${badPass.join(" | ")}`); }
  if (TIMING && v.timing && v.timingFails) {
    const tm = runTiming(dir, v.timingN, true);
    const first = tm.failed ? tm.stderr.split("\n").filter(Boolean).slice(0, 3).join(" / ") : "";
    const ok = tm.failed && tm.stderr.includes(v.timingFails);
    if (!ok) problems++;
    say(`- Timing: ${tm.failed ? "the harness crashed: " + first : "the harness ran"}${ok ? " (as claimed)" : " **(NOT as claimed)**"}`);
  } else if (TIMING && v.timing) {
    const tm = runTiming(dir, v.timingN);
    res.timing = tm;
    say(`- Timing${v.timingN ? " (" + v.timingN + " bookings)" : " (default size)"}: book ${tm.book} ms, status ${tm.status} ms, cancel ${tm.cancel} ms, total ${tm.total} ms, checksum ${tm.checksum}`);
    if (v.sameChecksumAs && results[v.sameChecksumAs] && results[v.sameChecksumAs].timing) {
      const ref = results[v.sameChecksumAs].timing;
      const okSum = ref.checksum === tm.checksum;
      if (!okSum) problems++;
      say(`- Checksum ${okSum ? "equals" : "**differs from**"} the ${v.sameChecksumAs} checksum`);
      const factor = ref.total / Math.max(1, tm.total);
      const okF = factor >= (v.factorAtLeast || 1);
      if (!okF) problems++;
      say(`- Speed-up: ${ref.total} ms / ${tm.total} ms = ${factor.toFixed(1)} times${okF ? "" : " **(below the claimed " + v.factorAtLeast + ")**"}`);
    }
    if (v.compareAt && TIMING) {
      const refDir = path.join(WORK, v.compareAt);
      const ref = runTiming(refDir, v.timingN);
      say(`- The same ${v.timingN} bookings on ${v.compareAt}: total ${ref.total} ms, checksum ${ref.checksum}; ${tm.checksum === ref.checksum ? "same checksum" : "different checksum"}, ${(tm.total / Math.max(1, ref.total)).toFixed(1)} times slower`);
      if (tm.total <= ref.total) { problems++; say("  - **not slower, as the verdict claims**"); }
    }
  }
  say("");
  results[v.id] = res;
}

// The filter run that reply bug-filter recommends, and the doubling experiment of replies faster-jit and faster-measure.
{
  const dir = path.join(WORK, "starter");
  const t = runTests(dir, "keeps the next");
  say(`## The filter run on the starter: \`java -cp out railsaathi.TestRunner "keeps the next"\``);
  say("");
  say("```text\n" + t.stdout.trimEnd() + "\n```");
  if (!(t.fails.length === 1 && t.fails[0] === BUG && t.passes.length === 0)) { problems++; say("**The filter did not run exactly the bug test.**"); }
  say("");
  if (TIMING) {
    const small = runTiming(dir, 10000), big = runTiming(dir, 20000);
    say(`## Doubling experiment on the starter`);
    say("");
    say(`- 10000 bookings: total ${small.total} ms (status ${small.status} ms, cancel ${small.cancel} ms)`);
    say(`- 20000 bookings: total ${big.total} ms (status ${big.status} ms, cancel ${big.cancel} ms)`);
    say(`- Ratio ${(big.total / Math.max(1, small.total)).toFixed(1)}: more than the 2 of a linear cost, so the slowness grows with n and is not a fixed warm-up cost.`);
    if (big.total / Math.max(1, small.total) < 2.5) { problems++; say("  - **ratio below 2.5**"); }
    const d3 = path.join(WORK, "stage-3");
    const s3s = runTiming(d3, 10000), s3b = runTiming(d3, 20000);
    say(`- Stage 3 for comparison: 10000 bookings ${s3s.total} ms, 20000 bookings ${s3b.total} ms`);
    say("");
  }
  say("## Starter test output");
  say("");
  say("```text\n" + results.starter.tests.stdout.trimEnd() + "\n```");
  say("");
  say("## Model solution test output (stage 3)");
  say("");
  say("```text\n" + results["stage-3"].tests.stdout.trimEnd() + "\n```");
  say("");
  if (TIMING) {
    say("## Timing output: the starter, then stage 2 (before task 3) and stage 3 (after it)");
    say("");
    say("```text\n" + [results.starter, results["stage-2"], results["stage-3"]].map(r => r.timing.stdout.trimEnd()).join("\n\n") + "\n```");
    say("");
  }
}
say(problems ? `**${problems} claim(s) did not hold.**` : "Every claim held.");
if (TIMING) fs.writeFileSync(path.join(HERE, "verify-report.md"), out.join("\n") + "\n");
process.exit(problems ? 1 : 0);
