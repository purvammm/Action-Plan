import java.util.*;

class Brute {
    // Exhaustive search over the set of people still waiting (a memoised bitmask): the first
    // waiting person either goes alone or shares with any other waiting person who fits.
    int[] people; int limit; int[] memo;

    public int numRescueBoats(int[] people, int limit) {
        if (people.length > 20) throw new IllegalArgumentException("the brute force handles n <= 20");
        this.people = people; this.limit = limit;
        memo = new int[1 << people.length];
        Arrays.fill(memo, -1);
        return best((1 << people.length) - 1);
    }

    int best(int waiting) {
        if (waiting == 0) return 0;
        if (memo[waiting] >= 0) return memo[waiting];
        int i = Integer.numberOfTrailingZeros(waiting);
        int rest = waiting & ~(1 << i);
        int result = 1 + best(rest);                                 // person i goes alone
        for (int j = i + 1; j < people.length; j++)
            if ((rest >> j & 1) == 1 && people[i] + people[j] <= limit)
                result = Math.min(result, 1 + best(rest & ~(1 << j)));
        return memo[waiting] = result;
    }
}
