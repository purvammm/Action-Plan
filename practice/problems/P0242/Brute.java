import java.util.Arrays;

class Brute {
    // Two strings are anagrams exactly when their sorted letters are equal: O(n log n).
    public boolean isAnagram(String s, String t) {
        char[] a = s.toCharArray(), b = t.toCharArray();
        Arrays.sort(a);
        Arrays.sort(b);
        return Arrays.equals(a, b);
    }
}
