// Try-it check: every palindromic substring of a short rake, counted by expanding around centres.
public class CountPal {
    public static void main(String[] args) {
        String s = "SAAS";
        int count = 0;
        StringBuilder found = new StringBuilder();
        for (int c = 0; c < s.length(); c++) {
            for (int[] e : new int[][]{{c, c}, {c, c + 1}}) {
                int lo = e[0], hi = e[1];
                while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
                    count++;
                    found.append(' ').append(s, lo, hi + 1);
                    lo--;
                    hi++;
                }
            }
        }
        System.out.println(count + ":" + found);
    }
}
