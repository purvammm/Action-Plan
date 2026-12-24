import java.util.*;

// Try it: the positive numbers up to 75 written only with the digits 2 and 7, counted one by one.
public class DigitSet75 {
    public static void main(String[] args) {
        List<Integer> found = new ArrayList<>();
        for (int x = 1; x <= 75; x++) if (String.valueOf(x).chars().allMatch(c -> c == '2' || c == '7')) found.add(x);
        System.out.println(found.size() + " " + found);
    }
}
