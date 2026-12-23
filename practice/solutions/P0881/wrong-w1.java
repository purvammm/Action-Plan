// Wrong version w1 of P0881: Pairing the two lightest people (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int numRescueBoats(int[] people, int limit) {
        Arrays.sort(people);
        int i = 0, boats = 0;
        while (i < people.length) {
            if (i + 1 < people.length && people[i] + people[i + 1] <= limit) i += 2;   // the two lightest together
            else i++;
            boats++;
        }
        return boats;
    }
}
