// Rail Saathi's booking form sends seat counts as text. Two ways to read them:
// a hand-written scan that clamps (the contract of the lesson's first problem), and
// Integer.parseInt, which rejects anything that is not exactly an integer.
public class ParseFields {
    public static void main(String[] args) {
        String[] fields = {"  +0042 seats", " 42", "-17", "2147483647", "2147483648", "-2147483649",
                           "   ", "4 5", "+-5", "\u20B9450"};
        System.out.printf("%-16s %-12s %s%n", "field", "scan", "Integer.parseInt");
        for (String f : fields) {
            System.out.printf("%-16s %-12d %s%n", "\"" + ascii(f) + "\"", scan(f), library(f));
        }
    }

    // Stages: skip spaces, read at most one sign, read digits behind an overflow guard.
    static int scan(String s) {
        int n = s.length(), i = 0;
        while (i < n && s.charAt(i) == ' ') i++;
        int sign = 1;
        if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
            if (s.charAt(i) == '-') sign = -1;
            i++;
        }
        int value = 0;   // invariant: value is the digits read so far, and value <= Integer.MAX_VALUE
        while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') {
            int digit = s.charAt(i) - '0';
            if (value > Integer.MAX_VALUE / 10
                    || (value == Integer.MAX_VALUE / 10 && digit > Integer.MAX_VALUE % 10)) {
                return sign == 1 ? Integer.MAX_VALUE : Integer.MIN_VALUE;
            }
            value = value * 10 + digit;
            i++;
        }
        return sign * value;
    }

    static String library(String s) {
        try {
            return String.valueOf(Integer.parseInt(s));
        } catch (NumberFormatException e) {
            return "NumberFormatException";
        }
    }

    // Shows non-ASCII characters as Unicode escapes so the output is plain ASCII.
    static String ascii(String s) {
        StringBuilder sb = new StringBuilder();
        for (char c : s.toCharArray()) {
            if (c < 128) sb.append(c);
            else sb.append(String.format("\\u%04X", (int) c));
        }
        return sb.toString();
    }
}
