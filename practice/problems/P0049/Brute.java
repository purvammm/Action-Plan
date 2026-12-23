import java.util.*;

class Brute {
    // Compares each word with the first word of every group found so far, by sorting both:
    // O(n^2 k log k) in the worst case, obviously correct.
    public List<List<String>> groupAnagrams(String[] strs) {
        List<List<String>> groups = new ArrayList<>();
        for (String w : strs) {
            List<String> home = null;
            for (List<String> g : groups) {
                if (sortedLetters(g.get(0)).equals(sortedLetters(w))) { home = g; break; }
            }
            if (home == null) { home = new ArrayList<>(); groups.add(home); }
            home.add(w);
        }
        return groups;
    }

    private static String sortedLetters(String s) {
        char[] c = s.toCharArray();
        Arrays.sort(c);
        return new String(c);
    }
}
