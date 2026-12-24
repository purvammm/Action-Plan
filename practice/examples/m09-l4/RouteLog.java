import java.util.ArrayDeque;
import java.util.Deque;

// Rail Saathi's journey planner logs a route as segments separated by '/': a station name moves
// forward to that station, ".." undoes the last move, "." and empty segments change nothing.
// The planner keeps the route as a stack of stations, and checks fare-rule templates for brackets.
public class RouteLog {
    public static void main(String[] args) {
        String[] logs = {"/Delhi/./Agra/../Gwalior//Jhansi/Lalitpur/../", "/../Pune", "/Surat/Vadodara/../../"};
        for (String log : logs) System.out.println(log + "  ->  " + simplify(log));

        String[] templates = {"{[()()]}", "{[(])}", "(([]", "]"};
        for (String t : templates) System.out.println("balanced(\"" + t + "\") = " + isBalanced(t));
    }

    // The deque is a stack whose top is its LAST element, so joining from the first element
    // prints the route from the origin.
    static String simplify(String log) {
        Deque<String> route = new ArrayDeque<>();
        for (String part : log.split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;
            if (part.equals("..")) {
                if (!route.isEmpty()) route.pollLast();      // nothing to undo at the origin
            } else {
                route.addLast(part);
            }
        }
        return "/" + String.join("/", route);
    }

    // Invariant: expected holds the closer each still-open bracket needs, innermost on top.
    static boolean isBalanced(String s) {
        Deque<Character> expected = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (c == '(') expected.push(')');
            else if (c == '[') expected.push(']');
            else if (c == '{') expected.push('}');
            else if (expected.isEmpty() || expected.pop() != c) return false;
        }
        return expected.isEmpty();
    }
}
