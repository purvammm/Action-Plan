import java.util.*;

class Brute {
    // Keep a list of groups (a name and a set of emails). Merge any two groups that share an
    // email, and repeat until no pair shares one. O(n^3 * k) in the worst case, fine for small n.
    public List<List<String>> accountsMerge(List<List<String>> accounts) {
        List<String> names = new ArrayList<>();
        List<Set<String>> groups = new ArrayList<>();
        for (List<String> a : accounts) {
            names.add(a.get(0));
            groups.add(new HashSet<>(a.subList(1, a.size())));
        }
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int i = 0; i < groups.size() && !changed; i++)
                for (int j = i + 1; j < groups.size() && !changed; j++)
                    if (!Collections.disjoint(groups.get(i), groups.get(j))) {
                        groups.get(i).addAll(groups.get(j));
                        groups.remove(j);
                        names.remove(j);
                        changed = true;
                    }
        }
        List<List<String>> out = new ArrayList<>();
        for (int i = 0; i < groups.size(); i++) {
            List<String> emails = new ArrayList<>(groups.get(i));
            Collections.sort(emails);
            List<String> row = new ArrayList<>();
            row.add(names.get(i));
            row.addAll(emails);
            out.add(row);
        }
        return out;
    }
}
