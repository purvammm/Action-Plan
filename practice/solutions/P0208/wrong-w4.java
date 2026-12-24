// Wrong version w4 of P0208: A set of words and a scan for prefixes (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Trie {
    private final Set<String> words = new HashSet<>();

    public Trie() {
    }

    public void insert(String word) {
        words.add(word);
    }

    public boolean search(String word) {
        return words.contains(word);
    }

    public boolean startsWith(String prefix) {
        for (String w : words) if (w.startsWith(prefix)) return true;   // looks at every word
        return false;
    }
}
