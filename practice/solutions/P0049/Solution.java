import java.util.*;

class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        // Invariant: after each word, groups maps every signature seen so far (the word's letters
        // in sorted order) to the list of words with that signature, in input order.
        Map<String, List<String>> groups = new HashMap<>();
        int i = 0; // @trace
        for (String word : strs) {
            char[] letters = word.toCharArray();
            Arrays.sort(letters);
            String key = new String(letters);         // equal for anagrams, and only for anagrams
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(word);
            Trace.row("i", i++, "word", word, "key", key, "groups", new TreeMap<>(groups)); // @trace
        }
        return new ArrayList<>(groups.values());
    }
}
