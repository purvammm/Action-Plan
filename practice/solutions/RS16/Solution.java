import java.util.*;

class Solution {
    public List<List<Integer>> couponCombinations(int[] coupons, int fare) {
        int[] values = coupons.clone();                  // do not reorder the caller's array
        Arrays.sort(values);                             // equal coupons side by side, cheapest first
        List<List<Integer>> result = new ArrayList<>();
        choose(values, 0, fare, new ArrayList<>(), result);
        return result;
    }

    // Invariant: chosen is a non-decreasing combination taken from values[0..start) and
    // remaining = fare - sum(chosen). The call adds every distinct way to finish chosen with
    // coupons from values[start..] to result, each distinct way exactly once.
    private void choose(int[] values, int start, int remaining, List<Integer> chosen, List<List<Integer>> result) {
        if (remaining == 0) {
            Trace.row("chosen", new ArrayList<>(chosen), "remaining", remaining, "i", "-", "coupon", "-", "action", "record a copy"); // @trace
            result.add(new ArrayList<>(chosen));         // a copy: chosen keeps changing
            return;
        }
        for (int i = start; i < values.length; i++) {
            Trace.row("chosen", new ArrayList<>(chosen), "remaining", remaining, "i", i, "coupon", values[i], "action", values[i] > remaining ? "stop: too big" : i > start && values[i] == values[i - 1] ? "skip: same value" : "take"); // @trace
            if (values[i] > remaining) break;                        // sorted: every later coupon is too big too
            if (i > start && values[i] == values[i - 1]) continue;   // this value was already tried in this position
            chosen.add(values[i]);                                   // choose
            choose(values, i + 1, remaining - values[i], chosen, result);   // explore: each coupon at most once
            chosen.remove(chosen.size() - 1);                        // un-choose (by index)
        }
    }
}
