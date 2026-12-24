// RubricTraps.java · the three Java traps that the interview rubric names in its "Correct, idiomatic
// Java" anchors (src/content/interview.js), shown on a real JDK 21 run so the claims can be rechecked.
// Run from the repository root: java --source 21 practice/banks/interview/RubricTraps.java
// The subtracting comparator below is the bug being demonstrated: never write it in course code.
import java.util.Arrays;

public class RubricTraps {
    public static void main(String[] args) {
        // 1. Integer compared with ==: autoboxing reuses cached objects only for small values
        //    (-128 to 127 by default), so == on two boxed 1000s compares two different objects.
        Integer a = 127, b = 127, c = 1000, d = 1000;
        System.out.println("boxed 127 == 127: " + (a == b) + "; boxed 1000 == 1000: " + (c == d) + "; equals: " + c.equals(d));

        // 2. int overflow: the sum of two large ints wraps around without any error.
        int x = 2_000_000_000, y = 2_000_000_000;
        System.out.println("int sum: " + (x + y) + "; long sum: " + ((long) x + y));

        // 3. A comparator that subtracts: Integer.MIN_VALUE - 1 overflows to a positive number,
        //    so the comparator claims MIN_VALUE > 1 and the sort order comes out wrong.
        Integer[] subtracting = { 1, Integer.MIN_VALUE, 0 };
        Integer[] comparing = subtracting.clone();
        Arrays.sort(subtracting, (p, q) -> p - q);
        Arrays.sort(comparing, Integer::compare);
        System.out.println("sorted with p - q: " + Arrays.toString(subtracting));
        System.out.println("sorted with Integer.compare: " + Arrays.toString(comparing));
    }
}
