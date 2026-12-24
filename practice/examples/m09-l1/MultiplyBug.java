// Try-it check: the carry must be added to the place on the left, not written over it.
public class MultiplyBug {
    public static void main(String[] args) {
        System.out.println("buggy: " + multiply("99", "99", true) + ", fixed: " + multiply("99", "99", false));
    }

    static String multiply(String a, String b, boolean buggy) {
        int m = a.length(), n = b.length();
        int[] digits = new int[m + n];
        for (int i = m - 1; i >= 0; i--) {
            for (int j = n - 1; j >= 0; j--) {
                int sum = (a.charAt(i) - '0') * (b.charAt(j) - '0') + digits[i + j + 1];
                digits[i + j + 1] = sum % 10;
                if (buggy) digits[i + j] = sum / 10;
                else digits[i + j] += sum / 10;
            }
        }
        StringBuilder sb = new StringBuilder();
        for (int d : digits) if (sb.length() > 0 || d != 0) sb.append(d);
        return sb.length() == 0 ? "0" : sb.toString();
    }
}
