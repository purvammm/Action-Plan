import java.util.Arrays;
import java.util.List;

/** Three JDK calls that take a range: where does each range end? (lesson 28.2, Try it) */
public class Ranges {
    public static void main(String[] args) {
        System.out.println("VADODARA".substring(2, 5));
        System.out.println(List.of("AMD", "NAD", "VDR", "BRH", "SUR").subList(1, 3));
        int[] berths = new int[6];
        Arrays.fill(berths, 1, 4, 9);
        System.out.println(Arrays.toString(berths));
    }
}
