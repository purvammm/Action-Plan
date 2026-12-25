package example.sangam.lru;

/**
 * A short demo: SangamEats keeps the three most recently viewed restaurant menus in memory.
 *
 * <pre>./mvnw -q exec:java</pre>
 */
public final class Main {
    private Main() {
    }

    public static void main(String[] args) {
        LruCache<String, String> menus = new LruCache<>(3, (id, menu) -> System.out.println("  evicted " + id + " (least recently used)"));
        String[][] steps = {
            {"put", "m_sangam_cafe"}, {"put", "m_biryani_house"}, {"put", "m_dosa_corner"},
            {"get", "m_sangam_cafe"}, {"put", "m_chaat_street"}, {"get", "m_biryani_house"}, {"get", "m_dosa_corner"},
        };
        for (String[] s : steps) {
            if (s[0].equals("put")) {
                System.out.println("put " + s[1]);
                menus.put(s[1], "menu of " + s[1]);
            } else {
                System.out.println("get " + s[1] + ": " + (menus.get(s[1]).isPresent() ? "hit" : "miss"));
            }
            System.out.println("  most to least recent: " + menus.keysByRecency());
        }
    }
}
