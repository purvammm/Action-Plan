import java.util.*;

class StringParsingTemplates {
    // Only the ASCII digits '0'..'9'. Character.isDigit also accepts digits of other scripts,
    // such as the Devanagari five, for which c - '0' is 2363, not 5.
    static boolean isAsciiDigit(char c) {
        return c >= '0' && c <= '9';
    }

    // Read an int from the front of s in stages: spaces, at most one sign, digits. Stop at the
    // first character that does not fit the stage; clamp to the int range on overflow.
    static int parseClamped(String s) {
        int n = s.length(), i = 0;
        while (i < n && s.charAt(i) == ' ') i++;                  // what varies: which characters to skip
        int sign = 1;
        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
            if (s.charAt(i) == '-') sign = -1;
            i++;
        }
        int value = 0;
        // Invariant: value is the number formed by the digits read so far, and
        // 0 <= value <= Integer.MAX_VALUE. Test BEFORE computing value * 10 + digit.
        while (i < n && isAsciiDigit(s.charAt(i))) {
            int digit = s.charAt(i) - '0';
            if (value > Integer.MAX_VALUE / 10
                    || (value == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {
                return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;   // what varies: clamp or reject
            }
            value = value * 10 + digit;
            i++;
        }
        return sign * value;                                       // safe: value <= MAX_VALUE
    }

    // The words of s (maximal runs of non-space characters), without regular expressions.
    // Invariant: before each outer step, words holds every word that ends before index i.
    static List<String> words(String s) {
        List<String> words = new ArrayList<>();
        int n = s.length(), i = 0;
        while (i < n) {
            while (i < n && s.charAt(i) == ' ') i++;              // skip a run of separators
            int start = i;
            while (i < n && s.charAt(i) != ' ') i++;              // scan one word
            if (i > start) words.add(s.substring(start, i));      // never add an empty word
        }
        return words;
    }

    // Exact product of two non-negative decimal strings without leading zeros.
    // Invariant: after the pair (i, j), the number written in digits (most significant first)
    // equals the sum of the digit products processed so far, each at its place, and every place
    // to the right of i + j holds a single digit 0..9.
    static String multiply(String a, String b) {
        int m = a.length(), n = b.length();
        int[] digits = new int[m + n];                             // an m-digit times an n-digit number has <= m + n digits
        for (int i = m - 1; i >= 0; i--) {
            for (int j = n - 1; j >= 0; j--) {
                int sum = (a.charAt(i) - '0') * (b.charAt(j) - '0') + digits[i + j + 1];
                digits[i + j + 1] = sum % 10;
                digits[i + j] += sum / 10;                         // add the carry; never overwrite it
            }
        }
        StringBuilder sb = new StringBuilder(m + n);
        for (int d : digits) {
            if (sb.length() == 0 && d == 0) continue;             // leading zeros
            sb.append(d);
        }
        return sb.length() == 0 ? "0" : sb.toString();
    }

    // Build text with one StringBuilder: append in a loop, then drop the trailing separator in O(1).
    static String joinWith(List<String> parts, String sep) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) sb.append(p).append(sep);
        if (!parts.isEmpty()) sb.setLength(sb.length() - sep.length());
        return sb.toString();
    }
}
