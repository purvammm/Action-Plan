import java.util.*;

class Solution {
    private int[] parent, size;

    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        int n = accounts.size();
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        // Invariant: after account i, two accounts among 0..i have the same root exactly when a
        // chain of shared emails links them, and firstOwner maps every email seen so far to the
        // first account that listed it.
        Map<String, Integer> firstOwner = new HashMap<>();
        for (int i = 0; i < n; i++) {
            List<String> account = accounts.get(i);
            for (int j = 1; j < account.size(); j++) {
                Integer owner = firstOwner.putIfAbsent(account.get(j), i);
                if (owner != null) union(owner, i);               // a shared email links the two accounts
            }
            Trace.row("account", i, "emails", account.subList(1, account.size()), "parent", parent.clone(), "firstOwner", new TreeMap<>(firstOwner)); // @trace
        }
        Map<Integer, List<String>> emailsByRoot = new HashMap<>();
        for (Map.Entry<String, Integer> e : firstOwner.entrySet())    // every distinct email, once
            emailsByRoot.computeIfAbsent(find(e.getValue()), r -> new ArrayList<>()).add(e.getKey());
        List<List<String>> merged = new ArrayList<>();
        for (Map.Entry<Integer, List<String>> e : emailsByRoot.entrySet()) {
            List<String> person = new ArrayList<>();
            person.add(accounts.get(e.getKey()).get(0));              // all of a person's accounts share the name
            person.addAll(e.getValue());
            Collections.sort(person.subList(1, person.size()));       // sort the emails, not the name
            merged.add(person);
        }
        return merged;
    }

    private int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];                            // path halving
            x = parent[x];
        }
        return x;
    }

    private void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;                                              // the smaller tree goes under the larger
        size[ra] += size[rb];
    }
}
