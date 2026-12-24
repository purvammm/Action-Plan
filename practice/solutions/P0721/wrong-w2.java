// Wrong version w2 of P0721: Attaching each account to the first group it touches (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        List<String> names = new ArrayList<>();
        List<Set<String>> groups = new ArrayList<>();
        for (List<String> account : accounts) {
            List<String> emails = account.subList(1, account.size());
            Set<String> home = null;
            for (Set<String> g : groups)
                if (!Collections.disjoint(g, emails)) { home = g; break; }   // the first group that shares an email
            if (home == null) { home = new HashSet<>(); groups.add(home); names.add(account.get(0)); }
            home.addAll(emails);
        }
        List<List<String>> merged = new ArrayList<>();
        for (int i = 0; i < groups.size(); i++) {
            List<String> person = new ArrayList<>();
            person.add(names.get(i));
            List<String> sorted = new ArrayList<>(groups.get(i));
            Collections.sort(sorted);
            person.addAll(sorted);
            merged.add(person);
        }
        return merged;
    }
}
