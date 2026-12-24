import java.util.ArrayDeque;
import java.util.Deque;

// Try-it check: ".." at the origin must do nothing; removeLast on an empty deque throws.
public class PathBug {
    public static void main(String[] args) {
        System.out.println("fixed: " + simplify("/../Pune", false));
        try {
            System.out.println("buggy: " + simplify("/../Pune", true));
        } catch (RuntimeException e) {
            System.out.println("buggy: " + e.getClass().getSimpleName());
        }
    }

    static String simplify(String log, boolean buggy) {
        Deque<String> route = new ArrayDeque<>();
        for (String part : log.split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;
            if (part.equals("..")) {
                if (buggy) route.removeLast();
                else if (!route.isEmpty()) route.pollLast();
            } else {
                route.addLast(part);
            }
        }
        return "/" + String.join("/", route);
    }
}
