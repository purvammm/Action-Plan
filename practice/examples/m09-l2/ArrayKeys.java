import java.util.*;

// Try-it check: an int[] used as a HashMap key is compared by identity, not by its contents.
public class ArrayKeys {
    public static void main(String[] args) {
        int[] a = counts("rail"), b = counts("lair");
        Map<int[], String> byArray = new HashMap<>();
        byArray.put(a, "rail");
        byArray.put(b, "lair");
        Map<String, String> byText = new HashMap<>();
        byText.put(Arrays.toString(a), "rail");
        byText.put(Arrays.toString(b), "lair");
        System.out.println("int[] keys: " + byArray.size() + ", Arrays.toString keys: " + byText.size()
                + ", a.equals(b) " + a.equals(b) + ", Arrays.equals(a, b) " + Arrays.equals(a, b));
    }

    static int[] counts(String w) {
        int[] c = new int[26];
        for (char ch : w.toCharArray()) c[ch - 'a']++;
        return c;
    }
}
