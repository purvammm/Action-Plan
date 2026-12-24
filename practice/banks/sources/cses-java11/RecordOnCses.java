// RecordOnCses.java · a Java 21 feature that the CSES judge cannot compile. CSES lists Java 11
// (cses.fi/howto, checked 24 December 2026), so a record (Java 16), a switch expression with
// arrows (Java 14) or a pattern-matching switch (Java 21) in a CSES submission is a compile error.
//   javac --release 11 RecordOnCses.java   fails: records are not supported in -source 11
//   javac --release 21 RecordOnCses.java   compiles
import java.io.*;
import java.util.*;

public class RecordOnCses {
    record Train(int number, int seats) {}

    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        List<Train> trains = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            StringTokenizer st = new StringTokenizer(in.readLine());
            trains.add(new Train(Integer.parseInt(st.nextToken()), Integer.parseInt(st.nextToken())));
        }
        long total = 0;
        for (Train t : trains) total += t.seats();
        System.out.println(total);
    }
}
