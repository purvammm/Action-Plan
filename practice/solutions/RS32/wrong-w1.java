// Wrong version w1 of RS32: Counting and multiplying in int (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        int[] byTwo = new int[2], byThree = new int[3];
        for (int i = 0; i < n; i++) {
            int w = Integer.parseInt(st.nextToken());
            byTwo[w % 2]++;
            byThree[w % 3]++;
        }
        int even = byTwo[0] * (byTwo[0] - 1) / 2 + byTwo[1] * (byTwo[1] - 1) / 2;   // int products
        int three = byThree[0] * (byThree[0] - 1) / 2 + byThree[1] * byThree[2];
        System.out.println(even + " " + three);
    }
}
