import java.util.HashMap;
import java.util.Map;

public class BoxedCounts {
    public static void main(String[] args) {
        Integer a = 127, b = 127;                 // autoboxing calls Integer.valueOf
        Integer c = 128, d = 128;
        System.out.println((a == b) + " " + (c == d));

        // Passenger counts per station, compared the wrong way and two right ways.
        Map<String, Integer> boarded = new HashMap<>();
        boarded.put("PUN", 1000);
        boarded.put("SUR", 1000);
        System.out.println("== on the boxes:    " + (boarded.get("PUN") == boarded.get("SUR")));
        System.out.println("equals:             " + boarded.get("PUN").equals(boarded.get("SUR")));
        System.out.println("unboxed to int:     " + (boarded.get("PUN").intValue() == boarded.get("SUR").intValue()));
    }
}
