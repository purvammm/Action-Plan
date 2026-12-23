// Wrong version w2 of CSES1068: A PrintWriter that is never flushed (generated from the reference by tools/run-java.mjs)
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        long n = Long.parseLong(in.readLine().trim());
        PrintWriter out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));
        out.print(n);
        while (n != 1) {
            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;
            out.print(' ');
            out.print(n);
        }
        out.println();                                  // still only in the buffer
    }
}
