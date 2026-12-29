package in.rasoirush.order;

import java.lang.reflect.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import net.ttddyy.dsproxy.ExecutionInfo;
import net.ttddyy.dsproxy.QueryInfo;
import net.ttddyy.dsproxy.listener.MethodExecutionContext;
import net.ttddyy.dsproxy.listener.MethodExecutionListener;
import net.ttddyy.dsproxy.listener.QueryExecutionListener;
import net.ttddyy.dsproxy.proxy.ParameterSetOperation;

/**
 * Records, while on, what the page code touched ("java" events) and every statement that reached
 * the database ("sql" events) with its bind values and the rows it returned.
 */
final class SqlTrace {
    private static final List<Map<String, Object>> EVENTS = new ArrayList<>();
    private static volatile boolean recording;
    private static Map<String, Object> current;
    /** Reads an entity's id without loading it, so the trace itself never triggers SQL. */
    static jakarta.persistence.PersistenceUnitUtil units;

    private SqlTrace() {}

    static void start() { EVENTS.clear(); current = null; recording = true; }

    static List<Map<String, Object>> stop() { recording = false; return new ArrayList<>(EVENTS); }

    static Object id(Object entity) { return units.getIdentifier(entity); }

    static void java(String what) {
        if (!recording) return;
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("k", "java");
        e.put("text", what);
        EVENTS.add(e);
    }

    /** One event per executed statement. */
    static final QueryExecutionListener QUERIES = new QueryExecutionListener() {
        @Override
        public void beforeQuery(ExecutionInfo info, List<QueryInfo> queries) {}

        @Override
        public void afterQuery(ExecutionInfo info, List<QueryInfo> queries) {
            if (!recording) return;
            for (QueryInfo q : queries) {
                Map<String, Object> e = new LinkedHashMap<>();
                e.put("k", "sql");
                e.put("sql", q.getQuery());
                List<String> params = new ArrayList<>();
                for (List<ParameterSetOperation> ops : q.getParametersList()) {
                    ops.stream().sorted(Comparator.comparing(op -> (Integer) op.getArgs()[0]))
                            .forEach(op -> params.add(format(op.getArgs().length > 1 ? op.getArgs()[1] : null)));
                }
                e.put("params", params);
                e.put("rows", 0);
                EVENTS.add(e);
                current = e;
            }
        }
    };

    /** Counts ResultSet.next() calls that returned true, for the statement that ran last. */
    static final MethodExecutionListener ROWS = new MethodExecutionListener() {
        @Override
        public void beforeMethod(MethodExecutionContext context) {}

        @Override
        public void afterMethod(MethodExecutionContext context) {
            if (recording && current != null && context.getTarget() instanceof ResultSet
                    && context.getMethod().getName().equals("next") && Boolean.TRUE.equals(context.getResult())) {
                current.put("rows", (Integer) current.get("rows") + 1);
            }
        }
    };

    private static String format(Object v) {
        if (v == null) return "null";
        if (v instanceof String s) return "'" + s + "'";
        if (v instanceof java.sql.Array a) {
            try {
                return format(a.getArray());
            } catch (SQLException ex) {
                return a.toString();
            }
        }
        if (v.getClass().isArray()) {
            List<String> items = new ArrayList<>();
            for (int i = 0; i < Array.getLength(v); i++) items.add(format(Array.get(v, i)));
            return "{" + String.join(",", items) + "}";
        }
        return String.valueOf(v);
    }
}
