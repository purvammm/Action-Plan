import java.util.*;

// Lesson 13.4 · Try it: the four neighbour queries of a TreeMap when the key is already present.
public class FloorLower {
    public static void main(String[] args) {
        TreeMap<Integer, Integer> calendar = new TreeMap<>(Map.of(10, 20, 25, 30));
        System.out.println("floorEntry(10) = " + calendar.floorEntry(10) + ", lowerEntry(10) = " + calendar.lowerEntry(10));
        System.out.println("ceilingEntry(10) = " + calendar.ceilingEntry(10) + ", higherEntry(10) = " + calendar.higherEntry(10));
    }
}
