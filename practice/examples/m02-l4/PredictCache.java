import java.util.*;

// Lesson 2.4 · try-it 3.
public class PredictCache {
    public static void main(String[] args) {
        Map<String, Integer> seats = new HashMap<>();
        seats.put("B1", 128);
        seats.put("B2", 128);
        System.out.println(seats.get("B1") == seats.get("B2"));
    }
}
