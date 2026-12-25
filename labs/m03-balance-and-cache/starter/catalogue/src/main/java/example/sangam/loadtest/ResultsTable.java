package example.sangam.loadtest;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TreeMap;

/**
 * The recorded results: results.csv (one row per scenario, read by verify.sh and verify.ps1) and results.md
 * (the same numbers as a table, with the lab's three "done when" checks). Recording a scenario again replaces
 * its row and keeps the others, so the scenarios can be recorded one at a time.
 */
public final class ResultsTable {
    public static final List<String> COLUMNS = List.of("scenario", "description", "backend", "algorithm", "rate",
            "requests", "errors", "p50_ms", "p95_ms", "p99_ms", "max_ms", "db_calls", "hit_ratio_pct", "stale",
            "slow_share_pct", "killed_at_s", "down_at_s", "errors_in_window", "requests_after_down",
            "errors_after_down", "by_instance", "recorded_at");
    /** The order of the rows, which is also the order of the lab's steps. */
    public static final List<String> SCENARIOS = List.of("lb-roundrobin", "lb-leastconn", "kill", "nocache", "cached",
            "stampede", "stampede-lb");

    /** One scenario's numbers; a missing value is an empty string. */
    public record Row(Map<String, String> values) {
        public Row {
            values = new LinkedHashMap<>(values);
        }

        public static Row of(String scenario) {
            Map<String, String> v = new LinkedHashMap<>();
            v.put("scenario", scenario);
            return new Row(v);
        }

        public Row with(String column, Object value) {
            if (!COLUMNS.contains(column)) throw new IllegalArgumentException("no column " + column);
            values.put(column, format(value));
            return this;
        }

        public String get(String column) {
            return values.getOrDefault(column, "");
        }

        public boolean has(String column) {
            return !get(column).isEmpty();
        }

        public double number(String column) {
            return has(column) ? Double.parseDouble(get(column)) : Double.NaN;
        }

        public String scenario() {
            return get("scenario");
        }
    }

    static String format(Object value) {
        String s = switch (value) {
            case null -> "";
            case Double d -> String.format(Locale.ROOT, "%.1f", d);
            case Float f -> String.format(Locale.ROOT, "%.1f", f);
            default -> value.toString();
        };
        return s.replace(',', ';').replace('\n', ' ').replace('\r', ' ');   // no quoting needed anywhere
    }

    private ResultsTable() {
    }

    public static Map<String, Row> read(Path csv) throws IOException {
        Map<String, Row> rows = new TreeMap<>();
        if (!Files.exists(csv)) return rows;
        List<String> lines = Files.readAllLines(csv, StandardCharsets.UTF_8);
        if (lines.isEmpty()) return rows;
        String[] header = lines.getFirst().split(",", -1);
        for (String line : lines.subList(1, lines.size())) {
            if (line.isBlank()) continue;
            String[] f = line.split(",", -1);
            Map<String, String> v = new LinkedHashMap<>();
            for (int i = 0; i < header.length && i < f.length; i++) {
                if (COLUMNS.contains(header[i]) && !f[i].isEmpty()) v.put(header[i], f[i]);
            }
            if (v.containsKey("scenario")) rows.put(v.get("scenario"), new Row(v));
        }
        return rows;
    }

    /** Merges the new rows into dir/results.csv and rewrites dir/results.md. */
    public static Map<String, Row> record(Path dir, Collection<Row> fresh) throws IOException {
        Files.createDirectories(dir);
        Map<String, Row> rows = read(dir.resolve("results.csv"));
        for (Row r : fresh) rows.put(r.scenario(), r);
        List<Row> ordered = ordered(rows);
        write(dir.resolve("results.csv"), csv(ordered));
        write(dir.resolve("results.md"), markdown(rows));
        return rows;
    }

    static List<Row> ordered(Map<String, Row> rows) {
        List<Row> out = new ArrayList<>();
        for (String s : SCENARIOS) if (rows.containsKey(s)) out.add(rows.get(s));
        for (Map.Entry<String, Row> e : rows.entrySet()) if (!SCENARIOS.contains(e.getKey())) out.add(e.getValue());
        return out;
    }

    static String csv(List<Row> rows) {
        StringBuilder b = new StringBuilder(String.join(",", COLUMNS)).append('\n');
        for (Row r : rows) {
            List<String> f = new ArrayList<>();
            for (String c : COLUMNS) f.add(r.get(c));
            b.append(String.join(",", f)).append('\n');
        }
        return b.toString();
    }

    static String markdown(Map<String, Row> rows) {
        StringBuilder b = new StringBuilder("# M3 lab results: balance and cache\n\n");
        b.append("Recorded by `java -jar catalogue.jar record`; latencies in milliseconds, nearest-rank percentiles over every request.\n\n");
        b.append("| Scenario | What was measured | Requests | Errors | p50 | p95 | p99 | DB calls | Notes |\n");
        b.append("|---|---|---:|---:|---:|---:|---:|---:|---|\n");
        for (Row r : ordered(rows)) {
            b.append("| ").append(r.scenario()).append(" | ").append(r.get("description")).append(" | ")
                    .append(r.get("requests")).append(" | ").append(r.get("errors")).append(" | ")
                    .append(r.get("p50_ms")).append(" | ").append(r.get("p95_ms")).append(" | ").append(r.get("p99_ms"))
                    .append(" | ").append(r.get("db_calls")).append(" | ").append(notes(r)).append(" |\n");
        }
        b.append("\n## Done when\n\n");
        for (DoneWhen.Check c : DoneWhen.checks(rows)) {
            b.append("- ").append(c.met() ? "**met**" : "**not yet**").append(": ").append(c.condition())
                    .append(". ").append(c.evidence()).append('\n');
        }
        return b.toString();
    }

    static String notes(Row r) {
        return switch (r.scenario()) {
            case "lb-roundrobin", "lb-leastconn" -> r.get("algorithm") + "; the slow app3 answered " + r.get("slow_share_pct")
                    + "% of requests (" + r.get("by_instance") + ")";
            case "kill" -> r.has("down_at_s")
                    ? "app2 killed at " + r.get("killed_at_s") + " s and marked DOWN at " + r.get("down_at_s") + " s; "
                    + r.get("errors_in_window") + " errors in between; " + r.get("errors_after_down") + " errors in the "
                    + r.get("requests_after_down") + " requests after DOWN"
                    : "app2 killed at " + r.get("killed_at_s") + " s; HAProxy never marked it DOWN; "
                    + r.get("errors_after_down") + " errors after the kill";
            case "nocache" -> "every request read PostgreSQL";
            case "cached" -> "hit ratio " + r.get("hit_ratio_pct") + "%";
            case "stampede", "stampede-lb" -> r.get("requests") + " simultaneous requests after a price change; "
                    + r.get("stale") + " stale menus";
            default -> "";
        };
    }

    private static void write(Path file, String text) throws IOException {
        Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
        Files.writeString(tmp, text, StandardCharsets.UTF_8);
        Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }
}
