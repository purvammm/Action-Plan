// The "fix the bug" task of lesson 6.4: shrinking only once in a shortest-window loop.
public class ShrinkBug {
    static int buggy(String coaches, int k) {
        int left = 0, ac = 0, best = Integer.MAX_VALUE;
        for (int right = 0; right < coaches.length(); right++) {
            if (coaches.charAt(right) == 'A') ac++;
            if (ac >= k) {
                best = Math.min(best, right - left + 1);
                if (coaches.charAt(left) == 'A') ac--;
                left++;
            }
        }
        return best == Integer.MAX_VALUE ? 0 : best;
    }

    static int fixed(String coaches, int k) {
        int left = 0, ac = 0, best = Integer.MAX_VALUE;
        for (int right = 0; right < coaches.length(); right++) {
            if (coaches.charAt(right) == 'A') ac++;
            while (ac >= k) {
                best = Math.min(best, right - left + 1);
                if (coaches.charAt(left) == 'A') ac--;
                left++;
            }
        }
        return best == Integer.MAX_VALUE ? 0 : best;
    }

    public static void main(String[] args) {
        System.out.println("buggy: " + buggy("GGAA", 2) + ", fixed: " + fixed("GGAA", 2));
    }
}
