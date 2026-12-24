import java.util.ArrayList;
import java.util.List;

// The "fix the bug" task of lesson 6.3: the leaving letter is removed one step late.
public class WindowBug {
    static List<Integer> buggy(String s, int k) {
        List<Integer> starts = new ArrayList<>();
        int[] count = new int[26];
        int repeats = 0;
        for (int right = 0; right < s.length(); right++) {
            if (++count[s.charAt(right) - 'a'] == 2) repeats++;
            if (right > k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;
            if (right >= k - 1 && repeats == 0) starts.add(right - k + 1);
        }
        return starts;
    }

    static List<Integer> fixed(String s, int k) {
        List<Integer> starts = new ArrayList<>();
        int[] count = new int[26];
        int repeats = 0;
        for (int right = 0; right < s.length(); right++) {
            if (++count[s.charAt(right) - 'a'] == 2) repeats++;
            if (right >= k && count[s.charAt(right - k) - 'a']-- == 2) repeats--;
            if (right >= k - 1 && repeats == 0) starts.add(right - k + 1);
        }
        return starts;
    }

    public static void main(String[] args) {
        System.out.println("buggy: " + buggy("abcab", 3) + ", fixed: " + fixed("abcab", 3));
    }
}
