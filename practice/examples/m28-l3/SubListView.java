import java.util.ArrayList;
import java.util.List;

/** An assistant says subList returns a copy. Does clearing it change the original? (lesson 28.3, Try it) */
public class SubListView {
    public static void main(String[] args) {
        List<String> route = new ArrayList<>(List.of("AMD", "NAD", "VDR", "SUR", "MUM"));
        List<String> middle = route.subList(1, 3);
        middle.clear();
        System.out.println(route);
    }
}
