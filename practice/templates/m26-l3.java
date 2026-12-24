import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

// Lesson 26.3 · String hashing and matching. Reuse what a comparison already learned: a rolling
// hash updates a window's fingerprint in O(1); the prefix function says how much of a partial
// match survives a mismatch.
class StringMatchingTemplates {
    // pi[i] = length of the longest proper prefix of s[0..i] that is also a suffix of it.
    // Invariant: before s[i] is compared, k == pi[i - 1]; on a mismatch k falls back along
    // pi[k - 1], pi[pi[k - 1] - 1], ..., the borders of s[0..i - 1], longest first. O(n) amortised.
    static int[] prefixFunction(String s) {
        int[] pi = new int[s.length()];
        for (int i = 1, k = 0; i < s.length(); i++) {
            while (k > 0 && s.charAt(i) != s.charAt(k)) k = pi[k - 1];
            if (s.charAt(i) == s.charAt(k)) k++;
            pi[i] = k;
        }
        return pi;
    }

    // Every start of pattern in text, overlaps included. O(n + m) time, O(m) space.
    // Invariant: before text[i] is read, j = length of the longest prefix of pattern ending at text[i - 1].
    static List<Integer> kmpSearch(String text, String pattern) {
        List<Integer> found = new ArrayList<>();
        int m = pattern.length();
        if (m == 0) return found;                       // what varies: the empty pattern's contract
        int[] pi = prefixFunction(pattern);
        for (int i = 0, j = 0; i < text.length(); i++) {
            while (j > 0 && text.charAt(i) != pattern.charAt(j)) j = pi[j - 1];
            if (text.charAt(i) == pattern.charAt(j)) j++;
            if (j == m) {
                found.add(i - m + 1);                   // the match ends at i
                j = pi[j - 1];                          // what varies: j = 0 for non-overlapping matches
            }
        }
        return found;
    }

    // z[i] = longest common prefix of s and s[i..] (z[0] left as 0). [l, r) is the rightmost
    // segment known to match a prefix; inside it z[i] starts from z[i - l]. O(n).
    static int[] zFunction(String s) {
        int n = s.length();
        int[] z = new int[n];
        for (int i = 1, l = 0, r = 0; i < n; i++) {
            if (i < r) z[i] = Math.min(r - i, z[i - l]);
            while (i + z[i] < n && s.charAt(z[i]) == s.charAt(i + z[i])) z[i]++;
            if (i + z[i] > r) { l = i; r = i + z[i]; }
        }
        return z;
    }

    // Polynomial hashes of every prefix, with two prime moduli and a random base, so that tests
    // written against a fixed base cannot target it. hash(l, r) is s[l..r) in O(1).
    static final class DoubleHash {
        static final long M1 = 1_000_000_007L, M2 = 998_244_353L;
        static final long B = 911_382_323L + new Random().nextInt(1 << 20);   // random base below both moduli
        final long[] h1, h2, p1, p2;

        DoubleHash(String s) {
            int n = s.length();
            h1 = new long[n + 1]; h2 = new long[n + 1]; p1 = new long[n + 1]; p2 = new long[n + 1];
            p1[0] = p2[0] = 1;
            for (int i = 0; i < n; i++) {
                h1[i + 1] = (h1[i] * B + s.charAt(i)) % M1;   // char values >= 1: "a" and "aa" differ
                h2[i + 1] = (h2[i] * B + s.charAt(i)) % M2;
                p1[i + 1] = p1[i] * B % M1;
                p2[i + 1] = p2[i] * B % M2;
            }
        }

        long hash(int l, int r) {                       // floorMod: the subtraction can be negative
            long a = Math.floorMod(h1[r] - h1[l] * p1[r - l], M1);
            long b = Math.floorMod(h2[r] - h2[l] * p2[r - l], M2);
            return a * M2 + b;                          // both in one long, below 1e18
        }
    }

    // Start of some substring of length len that occurs at least twice, or -1. O(n) expected.
    static int repeatOfLength(String s, DoubleHash h, int len) {
        Map<Long, Integer> first = new HashMap<>();
        for (int i = 0; i + len <= s.length(); i++) {
            Integer j = first.putIfAbsent(h.hash(i, i + len), i);
            if (j != null && s.regionMatches(i, s, j, len)) return i;   // verify, or accept a tiny risk
        }
        return -1;
    }

    // Binary search plus hashing: a repeat of length L contains a repeat of length L - 1, so the
    // predicate "a repeat of length L exists" is monotonic. O(n log n) expected.
    static String longestRepeat(String s) {
        DoubleHash h = new DoubleHash(s);
        int lo = 0, hi = Math.max(0, s.length() - 1), start = 0;   // invariant: a repeat of length lo exists
        while (lo < hi) {
            int mid = lo + (hi - lo + 1) / 2;           // round up, or lo = mid never moves
            int at = repeatOfLength(s, h, mid);
            if (at >= 0) { lo = mid; start = at; } else hi = mid - 1;
        }
        return s.substring(start, start + lo);
    }
}
