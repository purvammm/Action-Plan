package in.rasoirush.order;

import java.util.Locale;

import org.hibernate.resource.jdbc.spi.StatementInspector;

/** Records the writes Hibernate sends (sequence calls are left out: they depend on the run order). */
public class SqlTrace implements StatementInspector {
    @Override
    public String inspect(String sql) {
        String s = sql.trim().toLowerCase(Locale.ROOT);
        if (s.startsWith("insert") || s.startsWith("update") || s.startsWith("delete")) Trace.add("sql", sql);
        return sql;
    }
}
