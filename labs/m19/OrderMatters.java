import java.util.*;

// Module 19 lab · Does the order of the accounts change the answer? Two ways to merge accounts
// that share an email: union-find, and "attach each account to the first group that shares an
// email" (the tempting version, P0721#w2). Both run on every order of Kiran's three accounts and
// on 1 000 random orders of 40 accounts. Run: java --source 21 OrderMatters.java [seed] [orders]
public class OrderMatters {
    // ---------------------------------------------------------------- union-find merge
    static int[] parent, size;
    static int merges;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

    static void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
        merges++;
    }

    // Each person as the sorted set of their emails; the people sorted, so equal answers print equally.
    static List<String> byUnionFind(List<List<String>> accounts) {
        int n = accounts.size();
        parent = new int[n];
        size = new int[n];
        merges = 0;
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        Map<String, Integer> firstOwner = new HashMap<>();
        for (int i = 0; i < n; i++)
            for (String email : accounts.get(i).subList(1, accounts.get(i).size())) {
                Integer owner = firstOwner.putIfAbsent(email, i);
                if (owner != null) union(owner, i);
            }
        Map<Integer, TreeSet<String>> people = new HashMap<>();
        for (Map.Entry<String, Integer> e : firstOwner.entrySet())
            people.computeIfAbsent(find(e.getValue()), r -> new TreeSet<>()).add(e.getKey());
        return canonical(people.values());
    }

    // ---------------------------------------------------------------- the first-group version
    static List<String> byFirstGroup(List<List<String>> accounts) {
        List<Set<String>> groups = new ArrayList<>();
        for (List<String> account : accounts) {
            List<String> emails = account.subList(1, account.size());
            Set<String> home = null;
            for (Set<String> g : groups) if (!Collections.disjoint(g, emails)) { home = g; break; }
            if (home == null) { home = new TreeSet<>(); groups.add(home); }
            home.addAll(emails);                     // never merges two groups that already exist
        }
        return canonical(groups);
    }

    static List<String> canonical(Collection<? extends Set<String>> people) {
        List<String> out = new ArrayList<>();
        for (Set<String> p : people) out.add(new TreeSet<>(p).toString());
        Collections.sort(out);
        return out;
    }

    static List<String> account(String name, String... emails) {
        List<String> a = new ArrayList<>();
        a.add(name);
        a.addAll(Arrays.asList(emails));
        return a;
    }

    public static void main(String[] args) {
        long seed = args.length > 0 ? Long.parseLong(args[0]) : 19;
        int orders = args.length > 1 ? Integer.parseInt(args[1]) : 1000;

        List<List<String>> kiran = List.of(account("Kiran", "k1"), account("Kiran", "k2"), account("Kiran", "k2", "k1"));
        System.out.println("People found in Kiran's accounts A = [k1], B = [k2], C = [k2, k1], in every order:");
        int[][] perms = {{0, 1, 2}, {0, 2, 1}, {1, 0, 2}, {1, 2, 0}, {2, 0, 1}, {2, 1, 0}};
        for (int[] p : perms) {
            List<List<String>> order = new ArrayList<>();
            StringBuilder label = new StringBuilder();
            for (int i : p) { order.add(kiran.get(i)); label.append("ABC".charAt(i)); }
            int uf = byUnionFind(order).size(), fg = byFirstGroup(order).size();
            System.out.println("  " + label + ": union-find finds " + uf + ", first group finds " + fg + (fg == uf ? "" : "  <- wrong"));
        }

        Random rnd = new Random(seed);
        List<List<String>> accounts = new ArrayList<>();
        for (int person = 0; person < 12; person++) {
            int copies = 2 + rnd.nextInt(3);                     // 2 to 4 accounts per person
            for (int c = 0; c < copies; c++) {
                List<String> a = new ArrayList<>();
                a.add("P" + person);
                int k = 1 + rnd.nextInt(2);
                for (int j = 0; j < k; j++) a.add("p" + person + "e" + rnd.nextInt(4));
                accounts.add(a);
            }
        }
        while (accounts.size() > 40) accounts.remove(accounts.size() - 1);
        while (accounts.size() < 40) accounts.add(account("Q" + accounts.size(), "solo" + accounts.size()));
        List<String> expected = byUnionFind(accounts);
        int people = expected.size(), sameAnswer = 0, firstGroupWrong = 0, mergeRuleHolds = 0;
        for (int t = 0; t < orders; t++) {
            Collections.shuffle(accounts, rnd);
            List<String> uf = byUnionFind(accounts);
            if (uf.equals(expected)) sameAnswer++;
            if (merges == accounts.size() - uf.size()) mergeRuleHolds++;
            if (!byFirstGroup(accounts).equals(expected)) firstGroupWrong++;
        }
        System.out.println(orders + " random orders of " + accounts.size() + " accounts (seed " + seed + "), " + people + " people:");
        System.out.println("  union-find gave the same people in " + sameAnswer + " orders");
        System.out.println("  merges == accounts - people in " + mergeRuleHolds + " orders");
        System.out.println("  first group was wrong in " + firstGroupWrong + " orders");
    }
}
