import java.util.*;

class Brute {
    // A set of the inserted words. search is a set lookup; startsWith compares the prefix with
    // every stored word. Obviously right, but startsWith is O(total length of the words).
    private final Set<String> words = new HashSet<>();

    public Brute() {
    }

    public void insert(String word) {
        words.add(word);
    }

    public boolean search(String word) {
        return words.contains(word);
    }

    public boolean startsWith(String prefix) {
        for (String w : words) if (w.startsWith(prefix)) return true;
        return false;
    }
}
