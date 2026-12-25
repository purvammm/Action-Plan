package example.sangam.menus;

import java.sql.*;
import java.util.Arrays;
import java.util.Locale;
import java.util.Random;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import redis.clients.jedis.RedisClient;
import redis.clients.jedis.params.SetParams;

/**
 * Cache-aside for SangamEats menus: Valkey in front of PostgreSQL.
 * Read: GET menu:{id} from Valkey; on a miss, build the menu in PostgreSQL and SET it with a TTL plus jitter.
 * Write: update the row and commit in PostgreSQL first, then DEL the cached copy.
 */
public class MenuCache {
    static final int RESTAURANTS = 2_000, ITEMS = 12, READS = 20_000;
    static final int TTL_SECONDS = 300;      // five minutes
    static final double JITTER = 0.10;       // up to 10% extra, so menus cached together expire apart

    final Connection db;
    final RedisClient valkey;
    final Random random = new Random(42);
    long hits, misses;

    MenuCache(Connection db, RedisClient valkey) { this.db = db; this.valkey = valkey; }

    /** The read path: the cache first, the database only on a miss. */
    String menu(int restaurantId) throws SQLException {
        String key = "menu:" + restaurantId;
        String cached = valkey.get(key);
        if (cached != null) { hits++; return cached; }
        misses++;
        String fresh = loadMenu(restaurantId);
        long ttl = TTL_SECONDS + (long) (TTL_SECONDS * JITTER * random.nextDouble());
        valkey.set(key, fresh, SetParams.setParams().ex(ttl));
        return fresh;
    }

    /** The write path: change the row, commit, and only then delete the cached copy. */
    void changePrice(int restaurantId, int itemId, long pricePaise) throws SQLException {
        try (PreparedStatement ps = db.prepareStatement(
                "UPDATE menu_items SET price_paise = ? WHERE restaurant_id = ? AND item_id = ?")) {
            ps.setLong(1, pricePaise);
            ps.setInt(2, restaurantId);
            ps.setInt(3, itemId);
            ps.executeUpdate();
        }
        db.commit();
        valkey.del("menu:" + restaurantId);
    }

    /** One menu document built by the database: the work a hit saves. */
    String loadMenu(int restaurantId) throws SQLException {
        try (PreparedStatement ps = db.prepareStatement("""
                SELECT json_agg(json_build_object('item', item_id, 'name', name, 'pricePaise', price_paise)
                                ORDER BY item_id)::text
                FROM menu_items WHERE restaurant_id = ?""")) {
            ps.setInt(1, restaurantId);
            try (ResultSet rs = ps.executeQuery()) {
                rs.next();
                String menu = rs.getString(1);
                db.commit();
                return menu;
            }
        }
    }

    /** Reads restaurants with Zipf popularity and returns the hit and miss latencies in nanoseconds. */
    long[][] run(int reads, double[] cdf) throws SQLException {
        long[] hitNs = new long[reads], missNs = new long[reads];
        int h = 0, m = 0;
        for (int i = 0; i < reads; i++) {
            int id = Math.min(RESTAURANTS, 1 + Math.abs(Arrays.binarySearch(cdf, random.nextDouble()) + 1));
            long before = misses, t0 = System.nanoTime();
            menu(id);
            long ns = System.nanoTime() - t0;
            if (misses > before) missNs[m++] = ns; else hitNs[h++] = ns;
        }
        return new long[][] { Arrays.copyOf(hitNs, h), Arrays.copyOf(missNs, m) };
    }

    public static void main(String[] args) throws Exception {
        Locale.setDefault(Locale.ROOT);                    // the same number format everywhere
        String url = "jdbc:postgresql://" + env("PGHOST", "localhost") + ":" + env("PGPORT", "5432") + "/" + env("PGDATABASE", "sangam");
        try (Connection db = DriverManager.getConnection(url, env("PGUSER", "sangam"), env("PGPASSWORD", "sangam"));
             RedisClient valkey = RedisClient.create(env("VALKEY_HOST", "localhost"), Integer.parseInt(env("VALKEY_PORT", "6379")))) {
            db.setAutoCommit(false);
            try (Statement st = db.createStatement()) {
                st.execute("DROP TABLE IF EXISTS menu_items");
                st.execute("CREATE TABLE menu_items (restaurant_id int, item_id int, name text NOT NULL, "
                        + "price_paise bigint NOT NULL, PRIMARY KEY (restaurant_id, item_id))");
                st.execute("""
                        INSERT INTO menu_items
                        SELECT r, i, (ARRAY['Masala dosa', 'Idli sambar', 'Vada pav', 'Paneer tikka', 'Chole bhature',
                                            'Veg biryani', 'Pav bhaji', 'Rajma chawal', 'Poha', 'Dal makhani',
                                            'Aloo paratha', 'Filter coffee'])[i],
                               9900 + 1000 * i + 100 * mod(r, 7)
                        FROM generate_series(1, %d) r, generate_series(1, %d) i""".formatted(RESTAURANTS, ITEMS));
                st.execute("ANALYZE menu_items");
            }
            db.commit();
            double[] cdf = zipfCdf(RESTAURANTS, 1.0);
            MenuCache cache = new MenuCache(db, valkey);
            cache.run(3_000, cdf);                          // warm up the JVM and the connections
            valkey.flushAll();
            cache.hits = cache.misses = 0;
            System.out.printf("%,d restaurants with %d items each in PostgreSQL; cache-aside in Valkey, TTL %d s + up to %.0f%% jitter%n",
                    RESTAURANTS, ITEMS, TTL_SECONDS, JITTER * 100);

            long[][] ns = cache.run(READS, cdf);
            double h = (double) cache.hits / READS, hit = ms(ns[0], 50), miss = ms(ns[1], 50);
            double mean = (Arrays.stream(ns[0]).sum() + Arrays.stream(ns[1]).sum()) / 1e6 / READS;
            System.out.printf("%n%,d menu reads, Zipf s = 1.0, starting from an empty cache%n", READS);
            System.out.printf("  hit ratio      %.1f%% (%,d hits, %,d database reads)%n", 100 * h, cache.hits, cache.misses);
            System.out.printf("  hits           p50 %.3f ms   p99 %.3f ms%n", hit, ms(ns[0], 99));
            System.out.printf("  misses         p50 %.3f ms   p99 %.3f ms%n", miss, ms(ns[1], 99));
            System.out.printf("  mean, measured %.3f ms; from the medians, h × hit + (1 − h) × miss = %.3f ms%n",
                    mean, h * hit + (1 - h) * miss);
            long minTtl = Long.MAX_VALUE, maxTtl = 0;
            for (int id = 1; id <= 200; id++) {
                long ttl = valkey.ttl("menu:" + id);
                if (ttl > 0) { minTtl = Math.min(minTtl, ttl); maxTtl = Math.max(maxTtl, ttl); }
            }
            System.out.printf("  TTLs of the cached top-200 menus: %d s to %d s%n", minTtl, maxTtl);

            System.out.println("\nWrite path for menu:42: UPDATE and COMMIT in PostgreSQL, then DEL menu:42");
            System.out.println("  before: " + dish(cache.menu(42)) + " (from the cache)");
            long missesBefore = cache.misses;
            cache.changePrice(42, 1, 12_900);
            String after = dish(cache.menu(42));
            System.out.println("  after:  " + after + (cache.misses > missesBefore ? " (a miss: read from PostgreSQL)" : " (stale: from the cache)"));
            System.out.println("  next:   " + dish(cache.menu(42)) + " (a hit again)");
        }
    }

    static double[] zipfCdf(int n, double s) {
        double[] cdf = new double[n];
        double sum = 0;
        for (int k = 1; k <= n; k++) { sum += 1 / Math.pow(k, s); cdf[k - 1] = sum; }
        for (int k = 0; k < n; k++) cdf[k] /= sum;
        return cdf;
    }

    static double ms(long[] ns, int percentile) {
        long[] sorted = ns.clone();
        Arrays.sort(sorted);
        return sorted[Math.min(sorted.length - 1, sorted.length * percentile / 100)] / 1e6;
    }

    /** The first dish of a menu document, with its price in rupees. */
    static String dish(String menuJson) {
        Matcher m = Pattern.compile("\"item\" : 1, \"name\" : \"([^\"]+)\", \"pricePaise\" : (\\d+)").matcher(menuJson);
        if (!m.find()) return "item 1 not found";
        long paise = Long.parseLong(m.group(2));
        return String.format("%s ₹%d.%02d", m.group(1), paise / 100, paise % 100);
    }

    static String env(String name, String fallback) {
        String v = System.getenv(name);
        return v == null || v.isBlank() ? fallback : v;
    }
}
