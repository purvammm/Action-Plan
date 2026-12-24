// Wrong version w3 of CSES1192: Scanner.nextLine() right after nextInt() (generated from the reference by tools/run-java.mjs)
import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        int n = in.nextInt(), m = in.nextInt();
        char[][] map = new char[n][];
        for (int r = 0; r < n; r++) map[r] = in.nextLine().toCharArray();   // the first call returns the rest of line 1
        int[] stack = new int[n * m];
        int rooms = 0;
        for (int r = 0; r < n; r++) {
            for (int c = 0; c < m; c++) {
                if (map[r][c] != '.') continue;
                rooms++;
                map[r][c] = '#';
                int top = 0;
                stack[top++] = r * m + c;
                while (top > 0) {
                    int cell = stack[--top], cr = cell / m, cc = cell % m;
                    if (cr > 0 && map[cr - 1][cc] == '.') { map[cr - 1][cc] = '#'; stack[top++] = cell - m; }
                    if (cr + 1 < n && map[cr + 1][cc] == '.') { map[cr + 1][cc] = '#'; stack[top++] = cell + m; }
                    if (cc > 0 && map[cr][cc - 1] == '.') { map[cr][cc - 1] = '#'; stack[top++] = cell - 1; }
                    if (cc + 1 < m && map[cr][cc + 1] == '.') { map[cr][cc + 1] = '#'; stack[top++] = cell + 1; }
                }
            }
        }
        System.out.println(rooms);
    }
}
