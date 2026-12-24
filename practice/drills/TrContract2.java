import java.util.Arrays;

public class TrContract2 {
    public static void main(String[] args) {
        int[] departures = {540, 600, 660, 720};
        System.out.println(Arrays.binarySearch(departures, 660));
        System.out.println(Arrays.binarySearch(departures, 610));
        System.out.println(Arrays.binarySearch(departures, 800));
        int i = Arrays.binarySearch(departures, 500);
        System.out.println(i < 0 ? -i - 1 : i);
    }
}
