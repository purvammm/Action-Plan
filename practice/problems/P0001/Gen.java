class Gen {
    // n = 10^4 with the only pair at the last two positions. The target is odd and every other
    // value is even and distinct, so a pair needs the single odd value and exactly one partner.
    static Object[] perfInput0(Random rnd) {
        int n = 10_000;
        int target = 2 * rnd.nextInt(400_000_000) + 1;
        int odd = 2 * rnd.nextInt(200_000_000) + 1;
        int partner = target - odd;
        Set<Integer> used = new HashSet<>();
        used.add(partner);
        int[] nums = new int[n];
        for (int i = 0; i < n - 2; i++) {
            int x;
            do { x = 2 * (rnd.nextInt(1_000_000_000) - 500_000_000); } while (!used.add(x));
            nums[i] = x;
        }
        nums[n - 2] = partner;
        nums[n - 1] = odd;
        return new Object[]{nums, target};
    }

    // Small inputs with exactly one valid pair: n from 2 to 8, values in [-5, 5].
    static Object[] stressInput(Random rnd, int t) {
        while (true) {
            int n = 2 + rnd.nextInt(Math.min(7, 1 + t / 30));
            int[] nums = new int[n];
            for (int i = 0; i < n; i++) nums[i] = rnd.nextInt(11) - 5;
            int target = rnd.nextInt(21) - 10;
            int pairs = 0;
            for (int i = 0; i < n; i++)
                for (int j = i + 1; j < n; j++)
                    if (nums[i] + nums[j] == target) pairs++;
            if (pairs == 1) return new Object[]{nums, target};
        }
    }
}
