package in.rasoirush.inventory;

import org.hibernate.resource.jdbc.spi.StatementInspector;

/** Prints every statement on the stock table, tagged with the sending thread. */
public class SqlLog implements StatementInspector {
    static volatile boolean on;

    @Override
    public String inspect(String sql) {
        if (on && sql.contains("stock")) System.out.println("   [" + Thread.currentThread().getName() + "] " + sql);
        return sql;
    }
}
