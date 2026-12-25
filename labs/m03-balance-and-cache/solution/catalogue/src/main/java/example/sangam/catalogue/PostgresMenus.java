package example.sangam.catalogue;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Optional;

/**
 * SangamEats menus in PostgreSQL: 2,000 restaurants with 12 dishes each, prices in paise.
 *
 * <p>Every menu read first runs {@code SELECT pg_sleep(0.020)}: a stand-in for the joins, price rules and stock
 * checks that make a real menu query cost tens of milliseconds on a busy database (simplified). It holds a pooled
 * connection for those 20 ms, as a real query would, so the pool size matters in a stampede.
 */
public final class PostgresMenus implements Menus, AutoCloseable {
    public static final int RESTAURANTS = 2_000;
    static final String[] DISHES = {"Masala dosa", "Idli sambar", "Vada pav", "Paneer tikka", "Chole bhature",
        "Veg biryani", "Pav bhaji", "Rajma chawal", "Poha", "Dal makhani", "Aloo paratha", "Filter coffee"};

    private final ConnectionPool pool;
    private final double workSeconds;

    private PostgresMenus(ConnectionPool pool, int workMs) {
        this.pool = pool;
        this.workSeconds = workMs / 1000.0;
    }

    /** Connects (retrying for up to 60 s while PostgreSQL starts), creates and seeds the tables once. */
    public static PostgresMenus connect(String url, String user, String password, int poolSize, int workMs)
            throws SQLException, InterruptedException {
        SQLException last = null;
        for (int attempt = 0; attempt < 60; attempt++) {
            try (Connection c = DriverManager.getConnection(url, user, password)) {
                createSchema(c);
                last = null;
                break;
            } catch (SQLException e) {
                last = e;
                Thread.sleep(1_000);
            }
        }
        if (last != null) throw last;
        return new PostgresMenus(new ConnectionPool(url, user, password, poolSize), workMs);
    }

    /** Three instances start together: an advisory lock lets exactly one of them create and fill the tables. */
    static void createSchema(Connection c) throws SQLException {
        c.setAutoCommit(false);
        try (Statement st = c.createStatement()) {
            st.execute("SELECT pg_advisory_xact_lock(4203)");
            st.execute("""
                    CREATE TABLE IF NOT EXISTS restaurants (
                      restaurant_id int PRIMARY KEY,
                      name text NOT NULL,
                      city text NOT NULL,
                      version bigint NOT NULL DEFAULT 1)""");
            st.execute("""
                    CREATE TABLE IF NOT EXISTS menu_items (
                      restaurant_id int NOT NULL REFERENCES restaurants,
                      item_id int NOT NULL,
                      name text NOT NULL,
                      price_paise bigint NOT NULL CHECK (price_paise > 0),
                      PRIMARY KEY (restaurant_id, item_id))""");
            try (ResultSet rs = st.executeQuery("SELECT count(*) FROM restaurants")) {
                rs.next();
                if (rs.getLong(1) == 0) {
                    st.execute("""
                            INSERT INTO restaurants (restaurant_id, name, city)
                            SELECT r,
                                   (ARRAY['Udupi', 'Malabar', 'Chettinad', 'Konkan', 'Awadhi', 'Punjabi', 'Bengali',
                                          'Hyderabadi'])[1 + mod(r, 8)] || ' Kitchen ' || r,
                                   (ARRAY['Pune', 'Bengaluru', 'Hyderabad', 'Mumbai', 'Chennai', 'Kolkata', 'Delhi',
                                          'Ahmedabad'])[1 + mod(r * 7, 8)]
                            FROM generate_series(1, %d) r""".formatted(RESTAURANTS));
                    st.execute("""
                            INSERT INTO menu_items (restaurant_id, item_id, name, price_paise)
                            SELECT r, i, (ARRAY[%s])[i], 9900 + 1000 * i + 100 * mod(r, 7)
                            FROM generate_series(1, %d) r, generate_series(1, %d) i"""
                            .formatted(dishArray(), RESTAURANTS, DISHES.length));
                    st.execute("ANALYZE restaurants");
                    st.execute("ANALYZE menu_items");
                }
            }
            c.commit();
        } catch (SQLException e) {
            c.rollback();
            throw e;
        }
    }

    private static String dishArray() {
        StringBuilder b = new StringBuilder();
        for (String d : DISHES) b.append(b.isEmpty() ? "" : ", ").append('\'').append(d).append('\'');
        return b.toString();
    }

    @Override
    public Optional<String> load(int restaurantId) {
        try {
            return pool.with(c -> {
                try (PreparedStatement work = c.prepareStatement("SELECT pg_sleep(?)")) {
                    work.setDouble(1, workSeconds);
                    work.execute();
                }
                try (PreparedStatement ps = c.prepareStatement("""
                        SELECT r.name, r.city, r.version, i.item_id, i.name, i.price_paise
                        FROM restaurants r JOIN menu_items i ON i.restaurant_id = r.restaurant_id
                        WHERE r.restaurant_id = ?
                        ORDER BY i.item_id""")) {
                    ps.setInt(1, restaurantId);
                    try (ResultSet rs = ps.executeQuery()) {
                        StringBuilder items = new StringBuilder();
                        String head = null;
                        while (rs.next()) {
                            if (head == null) {
                                head = "{\"restaurant\":" + restaurantId + ",\"name\":" + Json.quote(rs.getString(1))
                                        + ",\"city\":" + Json.quote(rs.getString(2)) + ",\"version\":" + rs.getLong(3);
                            }
                            items.append(items.isEmpty() ? "" : ",")
                                    .append("{\"item\":").append(rs.getInt(4))
                                    .append(",\"name\":").append(Json.quote(rs.getString(5)))
                                    .append(",\"pricePaise\":").append(rs.getLong(6)).append('}');
                        }
                        c.commit();
                        return head == null ? Optional.<String>empty() : Optional.of(head + ",\"items\":[" + items + "]}");
                    }
                }
            });
        } catch (SQLException e) {
            throw new IllegalStateException("menu " + restaurantId + " could not be read: " + e.getMessage(), e);
        }
    }

    @Override
    public long changePrice(int restaurantId, int itemId, long pricePaise) {
        try {
            return pool.with(c -> {
                try (PreparedStatement item = c.prepareStatement(
                        "UPDATE menu_items SET price_paise = ? WHERE restaurant_id = ? AND item_id = ?");
                     PreparedStatement version = c.prepareStatement(
                        "UPDATE restaurants SET version = version + 1 WHERE restaurant_id = ? RETURNING version")) {
                    item.setLong(1, pricePaise);
                    item.setInt(2, restaurantId);
                    item.setInt(3, itemId);
                    if (item.executeUpdate() == 0) {
                        c.rollback();
                        return -1L;
                    }
                    version.setInt(1, restaurantId);
                    try (ResultSet rs = version.executeQuery()) {
                        rs.next();
                        long v = rs.getLong(1);
                        c.commit();
                        return v;
                    }
                }
            });
        } catch (SQLException e) {
            throw new IllegalStateException("price of menu " + restaurantId + " could not be changed: " + e.getMessage(), e);
        }
    }

    @Override
    public void close() {
        pool.close();
    }
}
