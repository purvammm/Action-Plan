// Must NOT compile: there is no Arrays.sort(int[], Comparator). (java-sort-descending)
import java.util.*;

public class SortIntDescending {
    public static void main(String[] args) {
        int[] fares = {640, 455, 1710};
        Arrays.sort(fares, Collections.reverseOrder());
        System.out.println(Arrays.toString(fares));
    }
}
