// Wrong version w1 of P0721: Merging accounts by name (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        Map<String, TreeSet<String>> byName = new HashMap<>();
        for (List<String> account : accounts)
            byName.computeIfAbsent(account.get(0), k -> new TreeSet<>()).addAll(account.subList(1, account.size()));
        List<List<String>> merged = new ArrayList<>();
        for (Map.Entry<String, TreeSet<String>> e : byName.entrySet()) {
            List<String> person = new ArrayList<>();
            person.add(e.getKey());
            person.addAll(e.getValue());           // a TreeSet is already sorted
            merged.add(person);
        }
        return merged;
    }
}
