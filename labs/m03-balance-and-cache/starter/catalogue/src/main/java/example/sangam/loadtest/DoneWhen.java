package example.sangam.loadtest;

import example.sangam.loadtest.ResultsTable.Row;

import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The lab's "done when" conditions, read from the recorded rows. verify.sh and verify.ps1 apply the same rules
 * to results.csv on their own; this copy only writes the summary at the end of results.md.
 */
public final class DoneWhen {
    /** The cached p95 must be at least this many times lower than the p95 without the cache. */
    public static final double MIN_SPEEDUP = 5.0;
    /** The kill scenario must keep sending this many requests after the DOWN, so "no failures" means something. */
    public static final int MIN_REQUESTS_AFTER_DOWN = 1_000;

    public record Check(String condition, boolean met, String evidence) {
    }

    private DoneWhen() {
    }

    public static List<Check> checks(Map<String, Row> rows) {
        return List.of(compared(rows.get("lb-roundrobin"), rows.get("lb-leastconn")), survivedKill(rows.get("kill")),
                cachedFaster(rows.get("nocache"), rows.get("cached")), oneCall(rows.get("stampede")));
    }

    static Check compared(Row rr, Row lc) {
        String condition = "Round robin and least connections compared with one slow instance";
        if (rr == null || lc == null) return new Check(condition, false, "Record both with `record lb`.");
        boolean ok = rr.get("algorithm").equals("roundrobin") && lc.get("algorithm").equals("leastconn");
        String evidence = String.format(Locale.ROOT, "be_rr used %s (p95 %s ms) and be_catalogue used %s (p95 %s ms).",
                rr.get("algorithm"), rr.get("p95_ms"), lc.get("algorithm"), lc.get("p95_ms"));
        if (!lc.get("algorithm").equals("leastconn")) evidence += " Switch be_catalogue to `balance leastconn` (lab step 3).";
        return new Check(condition, ok, evidence);
    }

    static Check survivedKill(Row kill) {
        String condition = "No request fails after the health-check interval";
        if (kill == null) return new Check(condition, false, "Record it with `record kill`.");
        if (!kill.has("down_at_s")) {
            return new Check(condition, false, "HAProxy never marked app2 DOWN, so " + kill.get("errors_after_down")
                    + " requests failed after the kill; add the health checks (lab step 4).");
        }
        long errors = (long) kill.number("errors_after_down"), after = (long) kill.number("requests_after_down");
        boolean ok = errors == 0 && after >= MIN_REQUESTS_AFTER_DOWN;
        String evidence = String.format(Locale.ROOT, "app2 was killed at %s s and marked DOWN at %s s; %d of the %d requests sent after that failed.",
                kill.get("killed_at_s"), kill.get("down_at_s"), errors, after);
        if (after < MIN_REQUESTS_AFTER_DOWN) evidence += " Too few requests came after the DOWN: detect faster (inter 1s fall 2).";
        return new Check(condition, ok, evidence);
    }

    static Check cachedFaster(Row nocache, Row cached) {
        String condition = "Cached p95 is at least " + (int) MIN_SPEEDUP + " times lower";
        if (nocache == null || cached == null) return new Check(condition, false, "Record both with `record cache`.");
        double without = nocache.number("p95_ms"), with = cached.number("p95_ms");
        double ratio = with > 0 ? without / with : 0;
        boolean clean = nocache.number("errors") == 0 && cached.number("errors") == 0;
        boolean ok = clean && ratio >= MIN_SPEEDUP;
        String evidence = String.format(Locale.ROOT, "p95 %.1f ms without the cache, %.1f ms with it: %.1f times lower.", without, with, ratio);
        if (!clean) evidence += " Both runs must be free of errors.";
        return new Check(condition, ok, evidence);
    }

    static Check oneCall(Row stampede) {
        String condition = "A replayed stampede makes one database call";
        if (stampede == null) return new Check(condition, false, "Record it with `record stampede`.");
        long calls = (long) stampede.number("db_calls");
        boolean ok = calls == 1 && stampede.number("errors") == 0 && stampede.number("stale") == 0;
        String evidence = String.format(Locale.ROOT, "%s simultaneous requests for menu:42 made %d database call%s; %s errors, %s stale menus.",
                stampede.get("requests"), calls, calls == 1 ? "" : "s", stampede.get("errors"), stampede.get("stale"));
        return new Check(condition, ok, evidence);
    }
}
