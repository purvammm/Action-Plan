import java.util.*;

public class Navigate {
    public static void main(String[] args) {
        TreeMap<Integer, Integer> fareFrom = new TreeMap<>(Map.of(1, 450, 32, 480, 91, 520, 182, 505, 274, 560));
        System.out.println("floorEntry(181) = " + fareFrom.floorEntry(181));
        TreeSet<Integer> departs = new TreeSet<>(List.of(330, 345, 410));
        System.out.println("ceiling(345) = " + departs.ceiling(345) + ", higher(345) = " + departs.higher(345));
    }
}
