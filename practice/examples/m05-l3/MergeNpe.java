import java.util.HashMap;
import java.util.Map;

public class MergeNpe {
    public static void main(String[] args) {
        String[] boardings = {"PUN", "SUR", "PUN"};

        Map<String, Integer> count = new HashMap<>();
        try {
            for (String s : boardings) count.put(s, count.get(s) + 1);   // get returns null the first time
        } catch (NullPointerException e) {
            System.out.println("put(s, get(s) + 1): " + e.getMessage());
        }

        Map<String, Integer> fixed = new HashMap<>();
        for (String s : boardings) fixed.merge(s, 1, Integer::sum);       // 1 if absent, else old + 1
        System.out.println("merge: PUN=" + fixed.get("PUN") + " SUR=" + fixed.get("SUR"));
    }
}
