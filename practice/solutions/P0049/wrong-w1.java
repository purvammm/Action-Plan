// Wrong version w1 of P0049: The char array as the key (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        Map<char[], List<String>> groups = new HashMap<>();
        for (String word : strs) {
            char[] letters = word.toCharArray();
            Arrays.sort(letters);
            groups.computeIfAbsent(letters, k -> new ArrayList<>()).add(word);   // arrays compare by identity
        }
        return new ArrayList<>(groups.values());
    }
}
