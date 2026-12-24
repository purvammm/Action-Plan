import java.util.*;

class Brute {
    // Decides, candidate by candidate, how many times to use it (0, 1, 2, ... while the sum fits),
    // and records the counts that reach the target exactly.
    public List<List<Integer>> combinationSum(int[] candidates, int target) {
        List<List<Integer>> out = new ArrayList<>();
        counts(candidates, 0, target, new ArrayList<>(), out);
        return out;
    }

    private void counts(int[] c, int i, int left, List<Integer> chosen, List<List<Integer>> out) {
        if (i == c.length) {
            if (left == 0) out.add(new ArrayList<>(chosen));
            return;
        }
        int used = 0;
        while (true) {
            counts(c, i + 1, left - used * c[i], chosen, out);
            if (left - (used + 1) * c[i] < 0) break;
            chosen.add(c[i]);
            used++;
        }
        for (int k = 0; k < used; k++) chosen.remove(chosen.size() - 1);
    }
}
