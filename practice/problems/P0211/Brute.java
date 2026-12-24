import java.util.*;

class Brute {
    // Keeps a list of the added words and compares a pattern with each word of the same length.
    // O(n * L) per search.
    private final List<String> words = new ArrayList<>();

    public Brute() {
    }

    public void addWord(String word) {
        words.add(word);
    }

    public boolean search(String pattern) {
        for (String w : words) {
            if (w.length() != pattern.length()) continue;
            boolean ok = true;
            for (int i = 0; i < w.length() && ok; i++) ok = pattern.charAt(i) == '.' || pattern.charAt(i) == w.charAt(i);
            if (ok) return true;
        }
        return false;
    }
}
