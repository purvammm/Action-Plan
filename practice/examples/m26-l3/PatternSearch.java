import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

public class PatternSearch {
    static long comparisons;

    // pi[i] = length of the longest proper prefix of p[0..i] that is also a suffix of it.
    static int[] prefixFunction(String p) {
        int[] pi = new int[p.length()];
        for (int i = 1, k = 0; i < p.length(); i++) {
            while (k > 0 && p.charAt(i) != p.charAt(k)) k = pi[k - 1];
            if (p.charAt(i) == p.charAt(k)) k++;
            pi[i] = k;
        }
        return pi;
    }

    // Invariant: before text[i] is read, j is the length of the longest prefix of p ending at text[i - 1].
    static List<Integer> kmp(String text, String p) {
        int[] pi = prefixFunction(p);
        List<Integer> found = new ArrayList<>();
        comparisons = 0;
        for (int i = 0, j = 0; i < text.length(); i++) {
            while (j > 0 && cmp(text.charAt(i), p.charAt(j)) != 0) j = pi[j - 1];
            if (cmp(text.charAt(i), p.charAt(j)) == 0) j++;
            if (j == p.length()) {
                found.add(i - p.length() + 1);
                j = pi[j - 1];                      // keep the overlap: matches may share letters
            }
        }
        return found;
    }

    static List<Integer> naive(String text, String p) {
        List<Integer> found = new ArrayList<>();
        comparisons = 0;
        for (int s = 0; s + p.length() <= text.length(); s++) {
            int j = 0;
            while (j < p.length() && cmp(text.charAt(s + j), p.charAt(j)) == 0) j++;
            if (j == p.length()) found.add(s);
        }
        return found;
    }

    static int cmp(char a, char b) {
        comparisons++;
        return Character.compare(a, b);
    }

    // Rabin-Karp with two moduli: a window matches only if both hashes match; then check the letters.
    static List<Integer> rabinKarp(String text, String p) {
        final long M1 = 1_000_000_007L, M2 = 998_244_353L, B = 131;
        int m = p.length();
        List<Integer> found = new ArrayList<>();
        if (m > text.length()) return found;
        long hp1 = 0, hp2 = 0, h1 = 0, h2 = 0, top1 = 1, top2 = 1;   // top = B^(m-1)
        for (int i = 0; i < m; i++) {
            hp1 = (hp1 * B + p.charAt(i)) % M1;
            hp2 = (hp2 * B + p.charAt(i)) % M2;
            h1 = (h1 * B + text.charAt(i)) % M1;
            h2 = (h2 * B + text.charAt(i)) % M2;
            if (i > 0) { top1 = top1 * B % M1; top2 = top2 * B % M2; }
        }
        for (int s = 0; ; s++) {
            if (h1 == hp1 && h2 == hp2 && text.regionMatches(s, p, 0, m)) found.add(s);
            if (s + m == text.length()) break;
            char out = text.charAt(s), in = text.charAt(s + m);
            h1 = ((h1 - out * top1 % M1 + M1) * B + in) % M1;        // drop the left letter, shift, add
            h2 = ((h2 - out * top2 % M2 + M2) * B + in) % M2;
        }
        return found;
    }

    public static void main(String[] args) {
        // One signal's aspect each minute: R red, Y yellow, G green. Find every R Y R Y G.
        String log = "RYRYRYGGRYRYGRYRRYRYG", pattern = "RYRYG";
        System.out.println("pi(" + pattern + ") = " + Arrays.toString(prefixFunction(pattern)));
        System.out.println("KMP:         " + kmp(log, pattern) + " with " + comparisons + " comparisons");
        System.out.println("naive:       " + naive(log, pattern) + " with " + comparisons + " comparisons");
        System.out.println("Rabin-Karp:  " + rabinKarp(log, pattern));
        System.out.println("overlapping: " + kmp("RYRYRYR", "RYR"));

        // A long red spell, searched for 999 reds then a green: the naive scan rereads the reds.
        String reds = "R".repeat(100_000), wanted = "R".repeat(999) + "G";
        System.out.println("worst case, naive: " + naive(reds, wanted).size() + " matches, " + comparisons + " comparisons");
        System.out.println("worst case, KMP:   " + kmp(reds, wanted).size() + " matches, " + comparisons + " comparisons");
    }
}
