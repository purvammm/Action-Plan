import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        long n = Long.parseLong(in.readLine().trim());   // 3n + 1 can pass 2^31 - 1, so long
        StringBuilder out = new StringBuilder();
        out.append(n);
        while (n != 1) {
            n = (n % 2 == 0) ? n / 2 : 3 * n + 1;
            out.append(' ').append(n);
        }
        System.out.println(out);                          // one write instead of hundreds
    }
}
