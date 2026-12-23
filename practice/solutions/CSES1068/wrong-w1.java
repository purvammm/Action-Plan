// Wrong version w1 of CSES1068: An int that overflows (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());   // 3n + 1 can pass 2^31 - 1, so long
        StringBuilder out = new StringBuilder();
        out.append(n);
        while (n != 1) {
            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;
            out.append(' ').append(n);
        }
        System.out.println(out);                          // one write instead of hundreds
    }
}
