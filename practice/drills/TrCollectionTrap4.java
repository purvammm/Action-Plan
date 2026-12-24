import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

public class TrCollectionTrap4 {
    public static void main(String[] args) {
        List<String> route = new ArrayList<>(List.of("NDLS", "AGC"));
        Set<List<String>> seen = new HashSet<>();
        seen.add(route);
        route.add("BPL");
        System.out.println(seen.contains(route));
        System.out.println(seen.contains(List.of("NDLS", "AGC")));
        System.out.println(seen.size());
    }
}
