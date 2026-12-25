package example.sangam.loadtest;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/**
 * HAProxy's statistics as CSV (the stats page with ";csv" appended): one row per frontend, backend and server.
 * The recorder reads each server's status (UP, DOWN, "no check", ...) and each backend's balancing algorithm.
 */
public final class HaproxyStats {

    /** One line of the CSV: proxy name, server name (or BACKEND), current sessions, status, last check, algorithm. */
    public record Row(String proxy, String server, int sessions, String status, String check, String algo) {
        public boolean down() {
            return status.startsWith("DOWN") || status.startsWith("MAINT");
        }

        public boolean checked() {
            return !status.equals("no check");
        }
    }

    private final List<Row> rows;

    private HaproxyStats(List<Row> rows) {
        this.rows = rows;
    }

    public static HaproxyStats parse(String csv) {
        List<Row> rows = new ArrayList<>();
        String[] lines = csv.split("\r?\n");
        if (lines.length == 0 || !lines[0].startsWith("# ")) return new HaproxyStats(rows);
        List<String> header = List.of(lines[0].substring(2).split(",", -1));
        int px = header.indexOf("pxname"), sv = header.indexOf("svname"), scur = header.indexOf("scur");
        int status = header.indexOf("status"), check = header.indexOf("check_status"), algo = header.indexOf("algo");
        for (int i = 1; i < lines.length; i++) {
            String[] f = lines[i].split(",", -1);
            if (f.length < header.size() - 1 || px < 0 || sv < 0 || status < 0) continue;
            rows.add(new Row(f[px], f[sv], parseInt(at(f, scur)), at(f, status), at(f, check), at(f, algo)));
        }
        return new HaproxyStats(rows);
    }

    private static String at(String[] f, int i) {
        return i >= 0 && i < f.length ? f[i] : "";
    }

    private static int parseInt(String s) {
        try {
            return Integer.parseInt(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    public boolean isEmpty() {
        return rows.isEmpty();
    }

    public Optional<Row> server(String backend, String server) {
        return rows.stream().filter(r -> r.proxy().equals(backend) && r.server().equals(server)).findFirst();
    }

    public List<Row> servers(String backend) {
        return rows.stream().filter(r -> r.proxy().equals(backend) && !r.server().equals("BACKEND")
                && !r.server().equals("FRONTEND")).toList();
    }

    /** The backend's balancing algorithm as HAProxy reports it (roundrobin, leastconn, ...), or "". */
    public String algo(String backend) {
        return server(backend, "BACKEND").map(Row::algo).orElse("");
    }
}
