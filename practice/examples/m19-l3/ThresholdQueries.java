import java.util.*;

// Lesson 19.3 · Several questions "were A and B connected by the end of year Y?", answered offline:
// sort the questions by year, then add the segments in order of year and answer each question when
// its year is reached. Every segment and every question is handled once.
public class ThresholdQueries {
    static final String[] NAME = {"Ahmedabad", "Vadodara", "Surat", "Mumbai", "Pune", "Nashik", "Rajkot", "Bhuj"};
    static int[] parent, size;

    static int find(int x) {
        while (parent[x] != x) {
            parent[x] = parent[parent[x]];
            x = parent[x];
        }
        return x;
    }

    static void union(int a, int b) {
        int ra = find(a), rb = find(b);
        if (ra == rb) return;
        if (size[ra] < size[rb]) { int t = ra; ra = rb; rb = t; }
        parent[rb] = ra;
        size[ra] += size[rb];
    }

    public static void main(String[] args) {
        int n = NAME.length;
        parent = new int[n];
        size = new int[n];
        for (int i = 0; i < n; i++) { parent[i] = i; size[i] = 1; }
        int[][] segments = {{0, 1, 1998}, {2, 3, 1995}, {4, 5, 2001}, {1, 2, 2004}, {3, 5, 2009},
                            {6, 7, 2003}, {0, 6, 2012}, {3, 4, 2015}, {1, 3, 2018}};
        int[][] questions = {{0, 4, 2005}, {7, 2, 2012}, {0, 4, 2010}, {5, 6, 2011}};   // {a, b, year}
        int[][] byYear = segments.clone();
        Arrays.sort(byYear, Comparator.comparingInt(s -> s[2]));
        Integer[] order = new Integer[questions.length];
        for (int i = 0; i < order.length; i++) order[i] = i;
        Arrays.sort(order, Comparator.comparingInt(i -> questions[i][2]));    // indices, so answers keep their place
        boolean[] answer = new boolean[questions.length];
        int next = 0;
        for (int i : order) {
            while (next < byYear.length && byYear[next][2] <= questions[i][2]) {
                union(byYear[next][0], byYear[next][1]);
                next++;
            }
            answer[i] = find(questions[i][0]) == find(questions[i][1]);
        }
        for (int i = 0; i < questions.length; i++)
            System.out.println(NAME[questions[i][0]] + " and " + NAME[questions[i][1]] + " by " + questions[i][2] + ": " + answer[i]);
    }
}
