import java.util.ArrayList;
import java.util.ConcurrentModificationException;
import java.util.List;

public class RemoveWhileIterating {
    public static void main(String[] args) {
        List<String> trains = new ArrayList<>(List.of("12951", "12009", "22209"));
        for (String t : trains) if (t.equals("12009")) trains.remove(t);
        System.out.println(trains);

        List<String> again = new ArrayList<>(List.of("12951", "12009", "22209"));
        try {
            for (String t : again) if (t.equals("12951")) again.remove(t);
            System.out.println(again);
        } catch (ConcurrentModificationException e) {
            System.out.println("ConcurrentModificationException");
        }

        List<String> safe = new ArrayList<>(List.of("12951", "12009", "22209"));
        safe.removeIf(t -> t.equals("12951"));
        System.out.println(safe);
    }
}
