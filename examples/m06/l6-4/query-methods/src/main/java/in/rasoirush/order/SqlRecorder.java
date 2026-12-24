package in.rasoirush.order;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.hibernate.resource.jdbc.spi.StatementInspector;

/** Records every SQL statement Hibernate prepares while recording is on. */
public class SqlRecorder implements StatementInspector {

    private static final List<String> statements = new ArrayList<>();
    private static volatile boolean recording;

    @Override
    public String inspect(String sql) {
        if (recording) {
            synchronized (statements) { statements.add(sql); }
        }
        return sql;
    }

    static void start() { synchronized (statements) { statements.clear(); } recording = true; }

    /** Stops recording and prints each distinct statement (on one line) with how often it ran. */
    static int stopAndPrint() {
        recording = false;
        Map<String, Integer> counts = new LinkedHashMap<>();
        synchronized (statements) { statements.forEach(s -> counts.merge(s, 1, Integer::sum)); }
        counts.forEach((sql, n) -> System.out.printf("   %2d x %s%n", n, sql.replaceAll("\\s+", " ")));
        return statements.size();
    }
}
