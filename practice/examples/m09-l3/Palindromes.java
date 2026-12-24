import java.util.Random;

// Rail Saathi's platform display shows where each coach of a rake will stop. A stretch of coaches
// that reads the same from both ends stops at the same marks when the train reverses at a terminus.
// Coach classes: L luggage, G general, S sleeper, A AC, P pantry.
public class Palindromes {
    static long steps;   // successful expansions, to measure the work

    public static void main(String[] args) {
        for (String text : new String[]{"Nitin", "Malayalam", "Rail Saathi", "A1-a"}) {
            System.out.println("isPalindrome(\"" + text + "\") = " + isPalindrome(text));
        }

        String rake = "LGSSASSAGSGPL";
        System.out.println("rake " + rake + ": longest symmetric stretch " + longestPalindrome(rake)
                + ", palindromic stretches " + countPalindromes(rake));

        String same = "S".repeat(2000);
        steps = 0;
        longestPalindrome(same);
        long worst = steps;
        StringBuilder sb = new StringBuilder();
        Random rnd = new Random(9);
        for (int i = 0; i < 2000; i++) sb.append("LGSAP".charAt(rnd.nextInt(5)));
        steps = 0;
        longestPalindrome(sb.toString());
        System.out.println("n = 2000: " + worst + " expansions when every coach is S, "
                + steps + " for a seeded random rake");
    }

    // Two pointers from the ends, skipping characters that are not letters or digits, ignoring case.
    static boolean isPalindrome(String s) {
        int i = 0, j = s.length() - 1;
        while (i < j) {
            if (!Character.isLetterOrDigit(s.charAt(i))) { i++; continue; }
            if (!Character.isLetterOrDigit(s.charAt(j))) { j--; continue; }
            if (Character.toLowerCase(s.charAt(i)) != Character.toLowerCase(s.charAt(j))) return false;
            i++;
            j--;
        }
        return true;
    }

    // Grows s[lo..hi] outwards while both ends match; returns the length of the palindrome found.
    static int expand(String s, int lo, int hi) {
        while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
            lo--;
            hi++;
            steps++;
        }
        return hi - lo - 1;
    }

    // Every palindrome has one centre: a character (odd length) or a gap (even length).
    static String longestPalindrome(String s) {
        int bestStart = 0, bestLen = 0;
        for (int c = 0; c < s.length(); c++) {
            int len = Math.max(expand(s, c, c), expand(s, c, c + 1));
            if (len > bestLen) {
                bestLen = len;
                bestStart = c - (len - 1) / 2;
            }
        }
        return s.substring(bestStart, bestStart + bestLen);
    }

    // Each successful step of an expansion is one more palindrome with that centre.
    static int countPalindromes(String s) {
        int count = 0;
        for (int c = 0; c < s.length(); c++) {
            for (int[] e : new int[][]{{c, c}, {c, c + 1}}) {
                int lo = e[0], hi = e[1];
                while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
                    count++;
                    lo--;
                    hi++;
                }
            }
        }
        return count;
    }
}
