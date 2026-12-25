package example.sangam.catalogue;

import example.sangam.loadtest.Recorder;

import java.util.Arrays;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

/**
 * {@code java -jar catalogue.jar serve} runs one instance of the menu catalogue;
 * {@code java -jar catalogue.jar record <what>} runs the lab's load generator and results recorder.
 *
 * <p>The service reads its settings from the environment, with the course defaults, so the same jar runs in
 * the lab's containers (compose.yaml) and directly on a machine:
 * <pre>
 * INSTANCE=app1  HOST=0.0.0.0  PORT=8080             name, listen address and port
 * PGHOST=localhost PGPORT=5432 PGDATABASE=catalogue PGUSER=sangam PGPASSWORD=sangam
 * VALKEY_HOST=localhost VALKEY_PORT=6379
 * DB_POOL=10  MENU_QUERY_MS=20                       JDBC connections; the stand-in cost of one menu query
 * SLOW_MS=0                                          slow mode from the start (also POST /admin/slow?ms=n)
 * ADMIN_ENABLED=false                                true turns on /admin/slow and /admin/crash
 * </pre>
 */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) throws Exception {
        String command = args.length == 0 ? "" : args[0];
        switch (command) {
            case "serve" -> serve(System.getenv());
            case "record" -> System.exit(Recorder.run(Arrays.copyOfRange(args, 1, args.length)));
            default -> {
                System.out.println("usage: java -jar catalogue.jar serve");
                System.out.println("       java -jar catalogue.jar record lb|kill|cache|stampede|all [options]   (record --help)");
                System.exit(command.isEmpty() || command.equals("--help") ? 0 : 2);
            }
        }
    }

    static String env(Map<String, String> env, String name, String fallback) {
        String v = env.get(name);
        return v == null || v.isBlank() ? fallback : v.trim();
    }

    static void serve(Map<String, String> env) throws Exception {
        // The JDK server closes idle keep-alive connections beyond 200 by default; a stampede of 1,000 open
        // connections would then lose most of them between requests.
        System.setProperty("sun.net.httpserver.maxIdleConnections", "2000");
        String instance = env(env, "INSTANCE", "app1");
        String host = env(env, "HOST", "0.0.0.0");
        int port = Integer.parseInt(env(env, "PORT", "8080"));
        String pgHost = env(env, "PGHOST", "localhost"), pgPort = env(env, "PGPORT", "5432"), db = env(env, "PGDATABASE", "catalogue");
        String valkeyHost = env(env, "VALKEY_HOST", "localhost");
        int valkeyPort = Integer.parseInt(env(env, "VALKEY_PORT", "6379"));
        int pool = Integer.parseInt(env(env, "DB_POOL", "10"));
        int workMs = Integer.parseInt(env(env, "MENU_QUERY_MS", "20"));
        long slowMs = Long.parseLong(env(env, "SLOW_MS", "0"));
        boolean admin = Boolean.parseBoolean(env(env, "ADMIN_ENABLED", "false"));

        Stats stats = new Stats(instance);
        PostgresMenus postgres = PostgresMenus.connect("jdbc:postgresql://" + pgHost + ":" + pgPort + "/" + db,
                env(env, "PGUSER", "sangam"), env(env, "PGPASSWORD", "sangam"), pool, workMs);
        ValkeyStore valkey = new ValkeyStore(valkeyHost, valkeyPort, stats);
        Menus menus = stats.counting(postgres);
        MenuCache cache = new MenuCache(menus, valkey, () -> ThreadLocalRandom.current().nextDouble());
        CatalogueServer server = new CatalogueServer(host, port, instance, cache, menus, stats, admin, slowMs,
                () -> Runtime.getRuntime().halt(137), System.out).start();
        System.out.printf("%s listening on %s:%d: menus from PostgreSQL %s:%s/%s (%d connections, %d ms a query), "
                        + "cache Valkey %s:%d (%s), slow mode %s, admin endpoints %s, Java %s%n",
                instance, host, server.port(), pgHost, pgPort, db, pool, workMs, valkeyHost, valkeyPort,
                valkey.ping() ? "PONG" : "not answering", slowMs == 0 ? "off" : slowMs + " ms", admin ? "on" : "off",
                Runtime.version());
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            server.close();
            valkey.close();
            postgres.close();
        }));
    }
}
