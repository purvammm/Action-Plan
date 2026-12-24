// Must NOT compile: a Comparator works on objects, and int[] holds primitives.
// verify.mjs checks that javac --release 21 rejects it with "no suitable method found for sort".
import java.util.*;

public class SortIntDescending {
    public static void main(String[] args) {
        int[] fares = {300, 120, 450};
        Arrays.sort(fares, Collections.reverseOrder());
        System.out.println(Arrays.toString(fares));
    }
}
