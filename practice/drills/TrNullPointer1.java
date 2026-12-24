import java.util.HashMap;
import java.util.Map;

public class TrNullPointer1 {
    public static void main(String[] args) {
        Map<String, Integer> waitlist = new HashMap<>();
        waitlist.put("12951", 4);
        int a = waitlist.getOrDefault("12952", 0);
        System.out.println(a);
        try {
            int b = waitlist.get("12952");
            System.out.println(b);
        } catch (NullPointerException e) {
            System.out.println("NullPointerException");
        }
        Integer c = waitlist.get("12952");
        System.out.println(c);
    }
}
