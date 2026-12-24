import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

public class ToMapDuplicate {
    public static void main(String[] args) {
        List<String> boardings = List.of("PUN", "SUR", "PUN");
        try {
            Map<String, Integer> m = boardings.stream().collect(Collectors.toMap(s -> s, s -> 1));
            System.out.println(m);
        } catch (IllegalStateException e) {
            System.out.println("toMap without a merge function: " + e.getClass().getSimpleName());
        }
        Map<String, Integer> counts = boardings.stream().collect(Collectors.toMap(s -> s, s -> 1, Integer::sum));
        System.out.println("with Integer::sum: PUN=" + counts.get("PUN") + " SUR=" + counts.get("SUR"));
        Map<String, Long> grouped = boardings.stream().collect(Collectors.groupingBy(s -> s, Collectors.counting()));
        System.out.println("groupingBy + counting: PUN=" + grouped.get("PUN") + " SUR=" + grouped.get("SUR"));
    }
}
