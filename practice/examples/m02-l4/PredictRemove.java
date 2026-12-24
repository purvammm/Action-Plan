import java.util.*;

// Lesson 2.4 · try-it 1.
public class PredictRemove {
    public static void main(String[] args) {
        List<Integer> platforms = new ArrayList<>(List.of(3, 1, 2));
        platforms.remove(1);
        System.out.println(platforms);
    }
}
