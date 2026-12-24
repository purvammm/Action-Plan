import java.util.*;

// Lesson 2.4 · == on Integer objects compares references. Integer.valueOf (and so autoboxing)
// returns shared cached objects for -128..127, so == "works" for small values only.
public class BoxedEquality {
    public static void main(String[] args) {
        Integer a = 127, b = 127, c = 128, d = 128;
        System.out.println("127 == 127: " + (a == b) + "   128 == 128: " + (c == d) + "   128 equals 128: " + c.equals(d));
        Integer e = -128, f = -128, g = -129, h = -129;
        System.out.println("-128 == -128: " + (e == f) + "   -129 == -129: " + (g == h));

        // The same trap inside a map: two stations with equal booking counts.
        for (int bookings : new int[]{100, 200}) {
            Map<String, Integer> count = new HashMap<>();
            for (int i = 0; i < bookings; i++) {
                count.merge("Pune", 1, Integer::sum);
                count.merge("Agra", 1, Integer::sum);
            }
            boolean sameRef = count.get("Pune") == count.get("Agra");
            boolean sameValue = count.get("Pune").equals(count.get("Agra"));
            int pune = count.get("Pune");                       // unbox one side: == now compares ints
            System.out.println(bookings + " each: get == get is " + sameRef + ", equals is " + sameValue
                    + ", int == Integer is " + (pune == count.get("Agra")));
        }
    }
}
