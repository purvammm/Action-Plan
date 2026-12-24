import java.util.*;

public class CountSplits {
    // The Try it value: the number of ways to split "anandvapi" into the given names.
    public static void main(String[] args) {
        String s = "anandvapi";
        Set<String> dict = Set.of("an", "and", "anand", "vapi", "dvapi");
        long[] ways = new long[s.length() + 1];
        ways[0] = 1;
        for (int i = 1; i <= s.length(); i++)
            for (int j = 0; j < i; j++)
                if (dict.contains(s.substring(j, i))) ways[i] += ways[j];
        System.out.println("ways = " + Arrays.toString(ways));
    }
}
