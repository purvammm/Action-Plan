import java.util.ArrayList;
import java.util.List;

public class TrStateLeak2 {
    static void pick(int[] stops, int i, List<Integer> path, List<List<Integer>> out) {
        if (i == stops.length) {
            out.add(path);
            return;
        }
        pick(stops, i + 1, path, out);
        path.add(stops[i]);
        pick(stops, i + 1, path, out);
        path.remove(path.size() - 1);
    }

    public static void main(String[] args) {
        List<List<Integer>> out = new ArrayList<>();
        pick(new int[]{1, 2}, 0, new ArrayList<>(), out);
        System.out.println(out.size());
        System.out.println(out);
    }
}
