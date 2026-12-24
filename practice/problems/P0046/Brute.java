import java.util.*;

class Brute {
    // Builds the permutations by insertion: start from one empty arrangement, and for each value
    // insert it into every position of every arrangement built so far.
    public List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> perms = new ArrayList<>();
        perms.add(new ArrayList<>());
        for (int x : nums) {
            List<List<Integer>> next = new ArrayList<>();
            for (List<Integer> p : perms)
                for (int pos = 0; pos <= p.size(); pos++) {
                    List<Integer> q = new ArrayList<>(p);
                    q.add(pos, x);
                    next.add(q);
                }
            perms = next;
        }
        return perms;
    }
}
