import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class Borders {
    static int[] prefixFunction(String s) {
        int[] pi = new int[s.length()];
        for (int i = 1, k = 0; i < s.length(); i++) {
            while (k > 0 && s.charAt(i) != s.charAt(k)) k = pi[k - 1];
            if (s.charAt(i) == s.charAt(k)) k++;
            pi[i] = k;
        }
        return pi;
    }

    // z[i] = length of the longest common prefix of s and s[i..]; [l, r) is the rightmost match seen.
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

    // Prefix hashes with two moduli: hash(l, r) of s[l..r) in O(1).
    static final long M1 = 1_000_000_007L, M2 = 998_244_353L, B = 131;
    static long[] h1, h2, p1, p2;
    static void build(String s) {
        int n = s.length();
        h1 = new long[n + 1]; h2 = new long[n + 1]; p1 = new long[n + 1]; p2 = new long[n + 1];
        p1[0] = p2[0] = 1;
        for (int i = 0; i < n; i++) {
            h1[i + 1] = (h1[i] * B + s.charAt(i)) % M1;
            h2[i + 1] = (h2[i] * B + s.charAt(i)) % M2;
            p1[i + 1] = p1[i] * B % M1;
            p2[i + 1] = p2[i] * B % M2;
        }
    }
    static long key(int l, int r) {
        long a = Math.floorMod(h1[r] - h1[l] * p1[r - l], M1), b = Math.floorMod(h2[r] - h2[l] * p2[r - l], M2);
        return a * M2 + b;                          // both hashes in one long: below 1e18
    }

    // Start of a substring of length len that occurs twice, or -1.
    static int repeatOfLength(String s, int len) {
        Map<Long, Integer> seen = new HashMap<>();
        for (int i = 0; i + len <= s.length(); i++) {
            Integer j = seen.putIfAbsent(key(i, i + len), i);
            if (j != null && s.regionMatches(i, s, j, len)) return i;   // verify: never trust a hash alone
        }
        return -1;
    }

    public static void main(String[] args) {
        String code = "PNQPN";
        int[] pi = prefixFunction(code);
        System.out.println("pi(" + code + ") = " + Arrays.toString(pi) + ", longest border: " + code.substring(0, pi[pi.length - 1]));

        for (String s : new String[]{"SRSRSR", "SRSRS"}) {
            int n = s.length(), border = prefixFunction(s)[n - 1], period = n - border;
            boolean repeated = border > 0 && n % period == 0;
            System.out.println(s + ": period " + period + (repeated ? ", " + (n / period) + " copies of " + s.substring(0, period) : ", not a repeated block"));
        }

        String board = "ABAC";
        String joined = board + "#" + new StringBuilder(board).reverse();
        int keep = prefixFunction(joined)[joined.length() - 1];   // the longest palindromic prefix
        System.out.println("shortest palindrome from " + board + ": " + new StringBuilder(board.substring(keep)).reverse() + board);

        String pattern = "RYR", text = "RYRYRYR";
        int[] z = zFunction(pattern + "$" + text);
        List<Integer> at = new ArrayList<>();
        for (int i = pattern.length() + 1; i < z.length; i++) if (z[i] == pattern.length()) at.add(i - pattern.length() - 1);
        System.out.println("z = " + Arrays.toString(z) + ", matches at " + at);

        // Longest substring that occurs twice: a repeat of length L contains a repeat of length L - 1,
        // so binary search on L, testing each length with hashes in O(n).
        String route = "NAGPURNAGARNAGPUR";
        build(route);
        int lo = 0, hi = route.length() - 1, start = 0;        // invariant: a repeat of length lo exists
        while (lo < hi) {
            int mid = lo + (hi - lo + 1) / 2;
            int s = repeatOfLength(route, mid);
            if (s >= 0) { lo = mid; start = s; } else hi = mid - 1;
        }
        System.out.println("longest repeat in " + route + ": " + route.substring(start, start + lo));
    }
}
