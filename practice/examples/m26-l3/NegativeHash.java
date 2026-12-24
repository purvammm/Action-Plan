public class NegativeHash {
    static final long M = 1_000_000_007L, B = 131;

    public static void main(String[] args) {
        String s = "PUNE-AGRA-PUNE";
        int n = s.length();
        long[] pre = new long[n + 1], pow = new long[n + 1];
        pow[0] = 1;
        for (int i = 0; i < n; i++) {
            pre[i + 1] = (pre[i] * B + s.charAt(i)) % M;
            pow[i + 1] = pow[i] * B % M;
        }
        // "PUNE" at 0 and at 10: the same substring must give the same hash.
        long a = (pre[4] - pre[0] * pow[4]) % M, b = (pre[14] - pre[10] * pow[4]) % M;
        System.out.println("with %:         " + a + " " + b + " equal: " + (a == b));
        long c = Math.floorMod(pre[4] - pre[0] * pow[4], M), d = Math.floorMod(pre[14] - pre[10] * pow[4], M);
        System.out.println("with floorMod:  " + c + " " + d + " equal: " + (c == d));
    }
}
