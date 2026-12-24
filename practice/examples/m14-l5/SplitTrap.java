// Lesson 14.5 · Try it: what String.split does with empty tokens, and why a serialiser writes a
// visible marker such as "#" for an empty subtree. Run: java --source 21 SplitTrap.java
import java.util.*;

public class SplitTrap {
    public static void main(String[] args) {
        System.out.println("\"1,,\".split(\",\")     -> " + Arrays.toString("1,,".split(",")));
        System.out.println("\"1,,\".split(\",\", -1) -> " + Arrays.toString("1,,".split(",", -1)));
        System.out.println("\"\".split(\",\")        -> " + Arrays.toString("".split(",")) + " of length " + "".split(",").length);
        System.out.println("\"1,#,#\".split(\",\")   -> " + Arrays.toString("1,#,#".split(",")));
    }
}
