// Compiles with --release 21 but not with --release 17: getFirst, getLast and reversed arrived with
// sequenced collections in Java 21. (java-sequenced)
import java.util.*;

public class SequencedMethods {
    public static void main(String[] args) {
        List<String> stops = new ArrayList<>(List.of("Delhi", "Agra", "Bhopal"));
        System.out.println(stops.getFirst() + " " + stops.getLast() + " " + stops.reversed());
    }
}
