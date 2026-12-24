import java.util.*;

// Lesson 21.2 · Classic greedy problems. Each rule comes with the reason it is safe:
//   reach   - every index up to reach is reachable, and nothing beyond it yet (stays ahead);
//   cut     - a block must extend to the last occurrence of everything inside it (forced choice);
//   sort    - sort by what a choice costs compared with the alternative (exchange argument);
//   passes  - constraints from the left and from the right, satisfied by one pass each (lower bound).
class ClassicGreedyTemplates {

    // Jump Game II by levels (BFS on a line). Indices 0..end are reachable in `jumps` jumps; reach
    // is the farthest index one more jump can reach. Returns -1 when the last index is unreachable,
    // so fewestJumps(nums) >= 0 also answers Jump Game I. O(n) time, O(1) space.
    static int fewestJumps(int[] nums) {
        int jumps = 0, end = 0, reach = 0;
        for (int i = 0; i < nums.length - 1; i++) {      // no jump is needed from the last index
            reach = Math.max(reach, i + nums[i]);
            if (i == end) {                               // the current level is fully scanned
                if (reach == end) return -1;              // stuck: nothing beyond end is reachable
                jumps++;
                end = reach;
            }
        }
        return jumps;
    }

    // Partition Labels: as many blocks as possible, each letter inside one block. O(n) time.
    static List<Integer> blockSizes(String s) {
        int[] last = new int[26];
        for (int i = 0; i < s.length(); i++) last[s.charAt(i) - 'a'] = i;
        List<Integer> sizes = new ArrayList<>();
        int start = 0, end = 0;
        // Invariant: end = the last occurrence of every letter seen since start; end only grows.
        for (int i = 0; i < s.length(); i++) {
            end = Math.max(end, last[s.charAt(i) - 'a']);
            if (i == end) {
                sizes.add(i - start + 1);
                start = i + 1;
            }
        }
        return sizes;
    }

    // Split 2n people evenly between A and B: sort by a - b and send the first n to A.
    // Exchange: if someone with a larger a - b goes to A while someone with a smaller one goes to
    // B, swapping them lowers the total by the difference of their differences. O(n log n).
    static int evenSplit(int[][] costs) {
        int[][] p = costs.clone();                        // do not reorder the caller's array
        Arrays.sort(p, Comparator.comparingInt(c -> c[0] - c[1]));   // safe while |a - b| < 2^30
        int n = p.length / 2, total = 0;
        for (int i = 0; i < p.length; i++) total += i < n ? p[i][0] : p[i][1];
        return total;
    }

    // Two passes for a rule that looks at both neighbours (Candy): each child needs at least the
    // length of the rising run that ends at it from the left, and the one from the right.
    static long twoPassTotal(int[] ratings) {
        int n = ratings.length;
        int[] give = new int[n];
        Arrays.fill(give, 1);
        for (int i = 1; i < n; i++) if (ratings[i] > ratings[i - 1]) give[i] = give[i - 1] + 1;
        for (int i = n - 2; i >= 0; i--) if (ratings[i] > ratings[i + 1]) give[i] = Math.max(give[i], give[i + 1] + 1);
        long total = 0;
        for (int g : give) total += g;
        return total;
    }

    // Queue Reconstruction by Height: tallest first (k ascending on ties), insert each at index k.
    // Shorter people inserted later never change how many taller-or-equal people stand before
    // anyone already placed. O(n^2) with ArrayList.add(index, x), fine for n <= 2000.
    static int[][] rebuildQueue(int[][] people) {
        int[][] p = people.clone();
        Arrays.sort(p, (x, y) -> x[0] != y[0] ? Integer.compare(y[0], x[0]) : Integer.compare(x[1], y[1]));
        List<int[]> queue = new ArrayList<>();
        for (int[] person : p) queue.add(person[1], person);
        return queue.toArray(new int[0][]);
    }
}
