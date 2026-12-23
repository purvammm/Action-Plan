// Wrong version w3 of CSES1068: A do-while loop that runs once too often for n = 1 (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        long n = Long.parseLong(in.readLine().trim());
        StringBuilder out = new StringBuilder();
        do {                                            // the body runs once before the test
            out.append(n).append(' ');
            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;
        } while (n != 1);
        out.append(1);
        System.out.println(out);
    }
}
