import java.util.*;

// Lesson 17.1, try it: the combinations template with and without the un-choose line.
public class NoUnchoose {
    static void choose(String[] s, int k, int start, List<String> path, List<List<String>> out, boolean undo) {
        if (path.size() == k) {
            out.add(new ArrayList<>(path));
            return;
        }
        for (int i = start; i < s.length; i++) {
            path.add(s[i]);                                   // choose
            choose(s, k, i + 1, path, out, undo);             // explore
            if (undo) path.remove(path.size() - 1);           // un-choose (missing in the buggy run)
        }
    }

    public static void main(String[] args) {
        String[] stations = {"A", "B", "C"};
        List<List<String>> buggy = new ArrayList<>(), fixed = new ArrayList<>();
        choose(stations, 2, 0, new ArrayList<>(), buggy, false);
        choose(stations, 2, 0, new ArrayList<>(), fixed, true);
        System.out.println("without un-choose: " + buggy);
        System.out.println("with un-choose:    " + fixed);
    }
}
