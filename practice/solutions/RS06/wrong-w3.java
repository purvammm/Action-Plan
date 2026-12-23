// Wrong version w3 of RS06: Never letting the window become empty (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestCalmStretch(String announcements, int k) {
        int[] count = new int[26];        // count[c] = announcements of type c inside [left, right]
        int distinct = 0, best = 0, left = 0;
        // Invariant: after each step, [left, right] holds at most k distinct types, and left is the
        // smallest start for which that is true; count and distinct describe exactly [left, right].
        for (int right = 0; right < announcements.length(); right++) {
            if (count[announcements.charAt(right) - 'A']++ == 0) distinct++;     // a new type enters
            while (distinct > k && left < right) {                              // keeps at least one letter
                if (--count[announcements.charAt(left) - 'A'] == 0) distinct--; // a type leaves completely
                left++;
            }
            best = Math.max(best, right - left + 1);                            // [left, right] is calm here
        }
        return best;
    }
}
