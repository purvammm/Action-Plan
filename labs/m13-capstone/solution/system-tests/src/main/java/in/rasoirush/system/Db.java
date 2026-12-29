package in.rasoirush.system;

import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Read-only queries on the services' databases, for the ledger checks. */
public final class Db {

    private Db() {
    }

    public static List<Map<String, Object>> rows(String database, String sql, Object... params) {
        try (var connection = DriverManager.getConnection(Env.jdbcUrl(database), Env.pgUser(), Env.pgPassword());
                var statement = connection.prepareStatement(sql)) {
            for (int i = 0; i < params.length; i++) {
                statement.setObject(i + 1, params[i]);
            }
            var rs = statement.executeQuery();
            var meta = rs.getMetaData();
            List<Map<String, Object>> rows = new ArrayList<>();
            while (rs.next()) {
                Map<String, Object> row = new LinkedHashMap<>();
                for (int c = 1; c <= meta.getColumnCount(); c++) {
                    row.put(meta.getColumnLabel(c), rs.getObject(c));
                }
                rows.add(row);
            }
            return rows;
        } catch (SQLException e) {
            throw new IllegalStateException(database + ": " + e.getMessage(), e);
        }
    }

    public static long count(String database, String sql, Object... params) {
        Object value = rows(database, sql, params).getFirst().values().iterator().next();
        return value == null ? 0 : ((Number) value).longValue();
    }

    public static List<String> strings(String database, String sql, Object... params) {
        return rows(database, sql, params).stream().map(r -> String.valueOf(r.values().iterator().next())).toList();
    }
}
