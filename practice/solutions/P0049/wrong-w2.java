// Wrong version w2 of P0049: The sum of the letter codes as the key (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        Map<Integer, List<String>> groups = new HashMap<>();
        for (String word : strs) {
            int key = 0;
            for (char c : word.toCharArray()) key += c;    // equal for anagrams, but not only for them
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(word);
        }
        return new ArrayList<>(groups.values());
    }
}
