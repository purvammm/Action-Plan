package in.rasoirush.isolation;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.postgresql.util.PSQLException;
import org.postgresql.util.ServerErrorMessage;

/**
 * Records every schedule of the isolation-lab simulator (lesson 5.4) on PostgreSQL.
 *
 * For each scenario, every interleaving of transaction A's and B's steps runs at READ COMMITTED,
 * REPEATABLE READ and SERIALIZABLE on two JDBC connections, one step at a time. A third connection
 * watches pg_stat_activity, so a statement that waits for a lock is reported as waiting before the
 * next step runs: the transcript order never depends on thread timing. A step scheduled for a
 * session that is still waiting is queued and runs as soon as that session is free. After an error
 * the session rolls back; after SQLSTATE 40001 it retries its whole transaction once, when both
 * scheduled transactions have finished.
 *
 * Usage: java -jar target/app.jar OUT_FILE [COMMITTED_FILE]
 * The recording date stays the committed one while the content is unchanged, so two runs give the
 * same bytes. Connection: PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD (default localhost:5432,
 * database rasoi, user and password rasoi). The recorder drops and recreates the tables stock,
 * customer_order, store and rider.
 */
public final class IsolationLabRecorder {

    // ---------------------------------------------------------------- scenarios

    /** What a step does: send this SQL, or decide in Java and send nothing. */
    sealed interface Action permits Send, Decide {}

    record Send(String sql) implements Action {}

    record Decide(String text) implements Action {}

    /** One step of a transaction: the plan the learner sees, and what it does given the session's last row. */
    record Step(String plan, Function<Map<String, Integer>, Action> action) {
        static Step sql(String sql) {
            return new Step(shorten(sql), row -> new Send(sql));
        }

        static Step commit() {
            return new Step("commit", row -> new Send("commit"));
        }

        boolean isCommit() {
            return plan.equals("commit");
        }
    }

    enum Kind { STOCK, PHANTOM, RIDERS }

    record Scenario(String id, Kind kind, String labelA, String labelB, List<String> reset, List<Step> a, List<Step> b,
                    String finalSql) {}

    static final String MILK = "where store_code = 'PNQ-BANER' and sku = 'RR-SKU-0042'";
    static final String MILK_SHORT = "where <the Baner milk row>";
    static final String PLACED = "select count(*) from customer_order where store_code = 'PNQ-BANER' and status = 'PLACED'";
    static final String ON_SHIFT = "select count(*) from rider where store_code = 'PNQ-BANER' and on_shift";

    static String shorten(String sql) {
        return sql.replace(MILK, MILK_SHORT);
    }

    static List<Step> readDecideWrite() {
        return List.of(
                Step.sql("select on_hand, reserved from stock " + MILK),
                new Step("if on_hand - reserved >= 1: update stock set reserved = <reserved it read> + 1 " + MILK_SHORT,
                        row -> row.get("on_hand") - row.get("reserved") >= 1
                                ? new Send("update stock set reserved = " + (row.get("reserved") + 1) + " " + MILK)
                                : new Decide("sold out: on_hand - reserved = " + (row.get("on_hand") - row.get("reserved")) + ", nothing is written")),
                Step.commit());
    }

    static List<Step> conditionalUpdate() {
        return List.of(Step.sql("update stock set reserved = reserved + 1 " + MILK + " and on_hand - reserved >= 1"), Step.commit());
    }

    static List<Step> lockThenDecide() {
        return List.of(
                Step.sql("select on_hand - reserved as available from stock " + MILK + " for update"),
                new Step("if available >= 1: update stock set reserved = reserved + 1 " + MILK_SHORT,
                        row -> row.get("available") >= 1
                                ? new Send("update stock set reserved = reserved + 1 " + MILK)
                                : new Decide("sold out: available = " + row.get("available") + ", nothing is written")),
                Step.commit());
    }

    static List<Step> askForBreak(String rider) {
        return List.of(
                Step.sql(ON_SHIFT),
                new Step("if count > 1: update rider set on_shift = false where name = '" + rider + "'",
                        row -> row.get("count") > 1
                                ? new Send("update rider set on_shift = false where name = '" + rider + "'")
                                : new Decide("only " + row.get("count") + " rider on shift: " + rider + "'s break is refused, nothing is written")),
                Step.commit());
    }

    static final List<String> STOCK_RESET = List.of("delete from stock", "insert into stock values ('PNQ-BANER', 'RR-SKU-0042', 1, 0)");

    static final List<Scenario> SCENARIOS = List.of(
            new Scenario("lost-update", Kind.STOCK, "Buyer A", "Buyer B", STOCK_RESET, readDecideWrite(), readDecideWrite(),
                    "select on_hand, reserved from stock " + MILK),
            new Scenario("conditional-update", Kind.STOCK, "Buyer A", "Buyer B", STOCK_RESET, conditionalUpdate(), conditionalUpdate(),
                    "select on_hand, reserved from stock " + MILK),
            new Scenario("for-update", Kind.STOCK, "Buyer A", "Buyer B", STOCK_RESET, lockThenDecide(), lockThenDecide(),
                    "select on_hand, reserved from stock " + MILK),
            new Scenario("phantom", Kind.PHANTOM, "Evening report (A)", "New order (B)",
                    List.of("delete from customer_order", "insert into customer_order values ('RR-PNQ-2027-000123', 'PNQ-BANER', 'PLACED'), "
                            + "('RR-PNQ-2027-000124', 'PNQ-BANER', 'PLACED'), ('RR-PNQ-2027-000125', 'PNQ-BANER', 'PLACED')"),
                    List.of(Step.sql(PLACED), Step.sql(PLACED), Step.commit()),
                    List.of(Step.sql("insert into customer_order values ('RR-PNQ-2027-000126', 'PNQ-BANER', 'PLACED')"), Step.commit()),
                    PLACED),
            new Scenario("write-skew", Kind.RIDERS, "Imran (A)", "Kavya (B)",
                    List.of("update rider set on_shift = true"), askForBreak("Imran"), askForBreak("Kavya"), ON_SHIFT));

    static final String SCHEMA = """
            drop table if exists stock, customer_order, rider, store;
            create table stock (store_code text, sku text, on_hand int not null, reserved int not null,
                                primary key (store_code, sku));
            create table customer_order (order_no text primary key, store_code text not null, status text not null);
            create table store (code text primary key, city text not null);
            insert into store values ('PNQ-BANER', 'Pune');
            create table rider (name text primary key, store_code text not null references store (code),
                                on_shift boolean not null);
            insert into rider values ('Imran', 'PNQ-BANER', true), ('Kavya', 'PNQ-BANER', true);
            """;

    record Level(String key, String name, int jdbc) {}

    static final List<Level> LEVELS = List.of(
            new Level("rc", "READ COMMITTED", Connection.TRANSACTION_READ_COMMITTED),
            new Level("rr", "REPEATABLE READ", Connection.TRANSACTION_REPEATABLE_READ),
            new Level("ser", "SERIALIZABLE", Connection.TRANSACTION_SERIALIZABLE));

    /** Every interleaving of a A-steps and b B-steps, as strings like "AABBA", in lexicographic order. */
    static List<String> interleavings(int a, int b) {
        List<String> out = new ArrayList<>();
        build("", a, b, out);
        return out;
    }

    private static void build(String prefix, int a, int b, List<String> out) {
        if (a == 0 && b == 0) {
            out.add(prefix);
            return;
        }
        if (a > 0) build(prefix + "A", a - 1, b, out);
        if (b > 0) build(prefix + "B", a, b - 1, out);
    }

    // ---------------------------------------------------------------- one run

    /** The texts of one scenario (SQL, results, errors), stored once and referenced by index. */
    static final class Texts {
        final List<String> list = new ArrayList<>();
        final Map<String, Integer> index = new LinkedHashMap<>();

        int of(String s) {
            return index.computeIfAbsent(s, k -> {
                list.add(k);
                return list.size() - 1;
            });
        }
    }

    record Result(String text, Map<String, Integer> row, int updated, SQLException error) {}

    final class Session implements AutoCloseable {
        final String name;
        final Connection c;
        final int pid;
        final ExecutorService worker = Executors.newSingleThreadExecutor();
        List<Step> steps;
        int scheduled;                 // how many of this session's steps the schedule has reached
        Future<Result> pending;        // a statement waiting for a lock
        int pendingStep;
        String pendingSql;
        final Deque<Integer> queue = new ArrayDeque<>();
        boolean failed;
        boolean serializationFailure;
        Map<String, Integer> lastRow = Map.of();
        boolean wroteOneRow;           // this attempt confirmed a reservation (STOCK scenarios)
        final List<Integer> counts = new ArrayList<>();

        Session(String name) throws SQLException {
            this.name = name;
            this.c = connect();
            c.setAutoCommit(false);
            try (Statement st = c.createStatement(); ResultSet rs = st.executeQuery("select pg_backend_pid()")) {
                rs.next();
                pid = rs.getInt(1);
            }
            c.commit();
        }

        void begin(List<Step> steps, Level level) throws SQLException {
            c.rollback();
            c.setTransactionIsolation(level.jdbc());
            this.steps = steps;
            scheduled = 0;
            pending = null;
            queue.clear();
            failed = false;
            serializationFailure = false;
            lastRow = Map.of();
            wroteOneRow = false;
            counts.clear();
        }

        Future<Result> submit(String sql) {
            return worker.submit(() -> execute(sql));
        }

        private Result execute(String sql) {
            try {
                if (sql.equals("commit")) {
                    c.commit();
                    return new Result("commit", Map.of(), -1, null);
                }
                try (Statement st = c.createStatement()) {
                    if (st.execute(sql)) {
                        try (ResultSet rs = st.getResultSet()) {
                            ResultSetMetaData md = rs.getMetaData();
                            Map<String, Integer> row = new LinkedHashMap<>();
                            rs.next();
                            List<String> parts = new ArrayList<>();
                            for (int i = 1; i <= md.getColumnCount(); i++) {
                                int v = rs.getInt(i);
                                row.put(md.getColumnLabel(i), v);
                                parts.add(md.getColumnCount() == 1 && md.getColumnLabel(i).equals("count") ? String.valueOf(v)
                                        : md.getColumnLabel(i) + "=" + v);
                            }
                            return new Result(String.join(", ", parts), row, -1, null);
                        }
                    }
                    int n = st.getUpdateCount();
                    return new Result(n + (n == 1 ? " row" : " rows"), Map.of(), n, null);
                }
            } catch (SQLException e) {
                return new Result(null, Map.of(), -1, e);
            }
        }

        @Override
        public void close() throws SQLException {
            worker.shutdownNow();
            c.close();
        }
    }

    final Texts texts = new Texts();
    final List<Object[]> events = new ArrayList<>();
    PreparedStatement waiting;
    Session a;
    Session b;
    int confirmed;

    Session other(Session s) {
        return s == a ? b : a;
    }

    void event(Session s, int step, String kind) {
        events.add(new Object[] { s.name, step, kind });
    }

    void event(Session s, int step, String kind, String sql, String text) {
        events.add(new Object[] { s.name, step, kind, sql == null ? -1 : texts.of(shorten(sql)), texts.of(text) });
    }

    /** Polls pg_stat_activity until the statement finishes or waits for a lock held by the other session. */
    String waitEventOrNull(Session s, Future<Result> f) throws Exception {
        for (int i = 0; i < 5000; i++) {
            if (f.isDone()) return null;
            waiting.setInt(1, s.pid);
            try (ResultSet rs = waiting.executeQuery()) {
                if (rs.next() && rs.getBoolean(2)) return rs.getString(1);
            }
            Thread.sleep(2);
        }
        throw new IllegalStateException(s.name + " neither finished nor waited");
    }

    /** Runs step n of session s: sends its SQL, or records the Java decision. Returns true if the session now waits. */
    boolean runStep(Session s, int n) throws Exception {
        Step def = s.steps.get(n - 1);
        Action action = def.action().apply(s.lastRow);
        if (action instanceof Decide d) {
            event(s, n, "java", null, d.text());
            return false;
        }
        String sql = ((Send) action).sql();
        Future<Result> f = s.submit(sql);
        String wait = waitEventOrNull(s, f);
        if (wait != null) {
            event(s, n, "wait", sql, wait);
            s.pending = f;
            s.pendingStep = n;
            s.pendingSql = sql;
            return true;
        }
        finish(s, n, sql, f.get());
        return false;
    }

    /** Records the result of step n; after an error the session rolls back and its remaining steps are skipped. */
    void finish(Session s, int n, String sql, Result r) throws SQLException {
        if (r.error() != null) {
            SQLException e = r.error();
            String state = e.getSQLState();
            String message = e.getMessage();
            String detail = null;
            if (e instanceof PSQLException pe && pe.getServerErrorMessage() != null) {
                ServerErrorMessage m = pe.getServerErrorMessage();
                message = m.getMessage();
                detail = m.getDetail();
            }
            String text = state + " " + normalise(message) + (detail == null ? "" : " (" + normalise(detail) + ")");
            event(s, n, "err", sql.equals("commit") ? null : sql, text);
            s.c.rollback();
            event(s, n, "rollback");
            s.failed = true;
            s.serializationFailure = "40001".equals(state);
            while (!s.queue.isEmpty()) event(s, s.queue.poll(), "skip");
            return;
        }
        if (sql.equals("commit")) {
            event(s, n, "commit");
            if (s.wroteOneRow) confirmed++;
            return;
        }
        event(s, n, "ok", sql, r.text());
        if (!r.row().isEmpty()) {
            s.lastRow = r.row();
            if (r.row().containsKey("count")) s.counts.add(r.row().get("count"));
        }
        if (r.updated() == 1 && sql.startsWith("update stock")) s.wroteOneRow = true;
    }

    static String normalise(String text) {
        // Deadlock reports name process and transaction IDs; none of the scenarios deadlocks, but keep runs byte-identical.
        return text.replaceAll("[Pp]rocess \\d+", "process N").replaceAll("transaction \\d+", "transaction N")
                .replaceAll("tuple \\(\\d+,\\d+\\)", "tuple (N,N)").replaceAll("\\s+", " ").trim();
    }

    /** After s ended its transaction, a waiting session gets its answer; then its queued steps run. */
    void settle(Session ended) throws Exception {
        Session w = other(ended);
        if (w.pending == null) return;
        Result r = w.pending.get(10, TimeUnit.SECONDS);
        int n = w.pendingStep;
        String sql = w.pendingSql;
        w.pending = null;
        finish(w, n, sql, r);
        drain(w);
    }

    void drain(Session s) throws Exception {
        while (!s.failed && s.pending == null && !s.queue.isEmpty()) {
            int n = s.queue.poll();
            boolean waits = runStep(s, n);
            if (!waits && endedTransaction(s, n)) settle(s);
        }
    }

    boolean endedTransaction(Session s, int n) {
        return s.failed || s.steps.get(n - 1).isCommit();
    }

    record Run(List<Object[]> events, String outcome, boolean waited, String state) {}

    Run run(Scenario sc, String schedule, Level level) throws Exception {
        try (Connection admin = connect(); Statement st = admin.createStatement()) {
            for (String sql : sc.reset()) st.execute(sql);
        }
        events.clear();
        confirmed = 0;
        a.begin(sc.a(), level);
        b.begin(sc.b(), level);
        for (char token : schedule.toCharArray()) {
            Session s = token == 'A' ? a : b;
            int n = ++s.scheduled;
            if (s.failed) {
                event(s, n, "skip");
                continue;
            }
            if (s.pending != null) {
                s.queue.add(n);
                event(s, n, "queued");
                continue;
            }
            boolean waits = runStep(s, n);
            if (!waits && endedTransaction(s, n)) settle(s);
            if (a.pending != null && b.pending != null) throw new IllegalStateException("both sessions wait: " + sc.id() + " " + schedule);
        }
        if (a.pending != null || b.pending != null) throw new IllegalStateException("a session still waits: " + sc.id() + " " + schedule);
        boolean waited = events.stream().anyMatch(e -> e[2].equals("wait"));
        boolean failure = a.serializationFailure || b.serializationFailure;
        boolean otherError = (a.failed && !a.serializationFailure) || (b.failed && !b.serializationFailure);
        if (otherError) throw new IllegalStateException("unexpected error in " + sc.id() + " " + schedule + " " + level.key());
        List<Integer> countsA = new ArrayList<>(a.counts);
        int confirmedBeforeRetry = confirmed;
        // A serialisation failure means "run the whole transaction again": retry once, after both finished.
        for (Session s : List.of(a, b)) {
            if (!s.serializationFailure) continue;
            event(s, 0, "retry");
            s.begin(s == a ? sc.a() : sc.b(), level);
            for (int n = 1; n <= s.steps.size(); n++) {
                if (runStep(s, n)) throw new IllegalStateException("a retry waited: " + sc.id() + " " + schedule);
                if (s.failed) throw new IllegalStateException("a retry failed: " + sc.id() + " " + schedule);
            }
        }
        String state;
        int value;
        try (Connection admin = connect(); Statement st = admin.createStatement(); ResultSet rs = st.executeQuery(sc.finalSql())) {
            rs.next();
            value = rs.getInt(rs.getMetaData().getColumnCount());
            state = switch (sc.kind()) {
                case STOCK -> "on_hand=" + rs.getInt(1) + ", reserved=" + rs.getInt(2) + ", reservations confirmed=" + confirmed;
                case PHANTOM -> "PLACED orders at PNQ-BANER: " + value + "; A counted " + countsA;
                case RIDERS -> "riders on shift at PNQ-BANER: " + value;
            };
        }
        String outcome = switch (sc.kind()) {
            case STOCK -> failure ? "serialization-failure" : confirmedBeforeRetry > 1 ? "lost-update" : "none";
            case PHANTOM -> failure ? "serialization-failure" : countsA.size() == 2 && !countsA.get(0).equals(countsA.get(1)) ? "phantom" : "none";
            case RIDERS -> failure ? "serialization-failure" : value == 0 ? "write-skew" : "none";
        };
        return new Run(List.copyOf(events), outcome, waited, state);
    }

    // ---------------------------------------------------------------- main and JSON

    public static void main(String[] args) throws Exception {
        if (args.length < 1) {
            System.err.println("usage: java -jar app.jar OUT_FILE [COMMITTED_FILE]");
            System.exit(2);
        }
        new IsolationLabRecorder().record(Path.of(args[0]), args.length > 1 ? Path.of(args[1]) : null);
    }

    void record(Path out, Path committed) throws Exception {
        String server;
        String driver;
        try (Connection admin = connect(); Statement st = admin.createStatement()) {
            st.execute(SCHEMA);
            try (ResultSet rs = st.executeQuery("show server_version")) {
                rs.next();
                server = rs.getString(1).replaceAll("\\s.*$", "");
            }
            driver = admin.getMetaData().getDriverVersion();
        }
        StringBuilder json = new StringBuilder();
        int runs = 0;
        try (Connection monitor = connect()) {
            monitor.setAutoCommit(true);
            waiting = monitor.prepareStatement("""
                    select wait_event_type || ':' || wait_event, wait_event_type = 'Lock' and cardinality(pg_blocking_pids(pid)) > 0
                    from pg_stat_activity where pid = ?""");
            a = new Session("A");
            b = new Session("B");
            List<String> scenarioJson = new ArrayList<>();
            for (Scenario sc : SCENARIOS) {
                texts.list.clear();
                texts.index.clear();
                List<String> runJson = new ArrayList<>();
                for (String schedule : interleavings(sc.a().size(), sc.b().size())) {
                    List<String> perLevel = new ArrayList<>();
                    for (Level level : LEVELS) {
                        Run r = run(sc, schedule, level);
                        runs++;
                        StringBuilder ev = new StringBuilder();
                        for (Object[] e : r.events()) {
                            if (!ev.isEmpty()) ev.append(',');
                            ev.append('[');
                            for (int i = 0; i < e.length; i++) {
                                if (i > 0) ev.append(',');
                                ev.append(e[i] instanceof String s ? str(s) : e[i].toString());
                            }
                            ev.append(']');
                        }
                        perLevel.add(str(level.key()) + ":{\"o\":" + str(r.outcome()) + ",\"w\":" + (r.waited() ? 1 : 0)
                                + ",\"f\":" + str(r.state()) + ",\"e\":[" + ev + "]}");
                    }
                    runJson.add("    " + str(schedule) + ":{" + String.join(",", perLevel) + "}");
                }
                StringBuilder s = new StringBuilder();
                s.append("  {\"id\":").append(str(sc.id()))
                        .append(",\"labels\":{\"A\":").append(str(sc.labelA())).append(",\"B\":").append(str(sc.labelB())).append('}')
                        .append(",\"legend\":").append(sc.kind() == Kind.STOCK ? "{" + str("<the Baner milk row>") + ":" + str(MILK) + "}" : "{}")
                        .append(",\"reset\":").append(list(sc.reset().stream().map(IsolationLabRecorder::shorten).toList()))
                        .append(",\"steps\":{\"A\":").append(list(sc.a().stream().map(Step::plan).toList()))
                        .append(",\"B\":").append(list(sc.b().stream().map(Step::plan).toList())).append('}')
                        .append(",\"final\":").append(str(shorten(sc.finalSql())))
                        .append(",\"text\":").append(list(texts.list))
                        .append(",\"runs\":{\n").append(String.join(",\n", runJson)).append("\n  }}");
                scenarioJson.add(s.toString());
            }
            a.close();
            b.close();
            json.append("{\"meta\":{")
                    .append("\"what\":").append(str("Two JDBC sessions, A and B, driven step by step through every interleaving of each scenario at three isolation levels; a third connection reports lock waits from pg_stat_activity"))
                    .append(",\"postgresql\":").append(str(server))
                    .append(",\"jdbc\":").append(str("PostgreSQL JDBC " + driver))
                    .append(",\"java\":").append(str(System.getProperty("java.vm.vendor") + " " + Runtime.version()))
                    .append(",\"runs\":").append(runs)
                    .append(",\"recorder\":").append(str("research/recorders/isolation-lab"))
                    .append(",\"recordedAt\":").append(str("@DATE@"))
                    .append(",\"format\":").append(str("runs[schedule][level] = {o: outcome, w: 1 if a statement waited for a lock, f: final state, e: events}. "
                            + "A schedule lists whose step runs next (AABB: A1 A2 B1 B2). An event is [session, step, kind, sql, text]: sql and text index the scenario's text list (-1: none). "
                            + "Kinds: ok (result), wait (waits for the other session's lock: wait event), err (SQLSTATE and message), java (decided in Java, no SQL), "
                            + "commit, rollback, queued (scheduled while the session waits; runs when it is free), skip (not run: the transaction failed), retry (the whole transaction again)."))
                    .append("},\n\"levels\":[[\"rc\",\"READ COMMITTED\"],[\"rr\",\"REPEATABLE READ\"],[\"ser\",\"SERIALIZABLE\"]],\n\"scenarios\":[\n")
                    .append(String.join(",\n", scenarioJson)).append("\n]}\n");
        }
        String content = json.toString();
        String date = LocalDate.now().toString();
        if (committed != null && Files.exists(committed)) {
            String old = Files.readString(committed, StandardCharsets.UTF_8);
            Matcher m = Pattern.compile("\"recordedAt\":\"(\\d{4}-\\d{2}-\\d{2})\"").matcher(old);
            if (m.find() && old.replace(m.group(0), "\"recordedAt\":\"@DATE@\"").equals(content)) date = m.group(1);
        }
        Files.writeString(out, content.replace("@DATE@", date), StandardCharsets.UTF_8);
        System.out.println("wrote " + out + ": " + runs + " runs, PostgreSQL " + server + ", recorded " + date);
    }

    static String list(List<String> items) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(',');
            sb.append(str(items.get(i)));
        }
        return sb.append(']').toString();
    }

    static String str(String s) {
        StringBuilder sb = new StringBuilder("\"");
        for (char ch : s.toCharArray()) {
            switch (ch) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
                    else sb.append(ch);
                }
            }
        }
        return sb.append('"').toString();
    }

    static Connection connect() throws SQLException {
        String url = "jdbc:postgresql://%s:%s/%s?ApplicationName=isolation-lab".formatted(
                env("PGHOST", "localhost"), env("PGPORT", "5432"), env("PGDATABASE", "rasoi"));
        return DriverManager.getConnection(url, env("PGUSER", "rasoi"), env("PGPASSWORD", "rasoi"));
    }

    static String env(String name, String fallback) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? fallback : v;
    }
}
