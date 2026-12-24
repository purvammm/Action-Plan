import java.util.*;

class CountingTemplates {
    // Anagram check with one 26-slot array (lower-case English letters only).
    // Invariant: after i steps, count[c] = (copies of c in s[0..i)) - (copies of c in t[0..i)).
    static boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;               // different lengths never match
        int[] count = new int[26];                                // what varies: 26, 128 (ASCII) or a HashMap
        for (int i = 0; i < s.length(); i++) {
            count[s.charAt(i) - 'a']++;
            count[t.charAt(i) - 'a']--;
        }
        for (int c : count) if (c != 0) return false;
        return true;
    }

    // A signature equal exactly for words in the same class: here, the same letter counts.
    // Each letter that occurs is followed by its count, so a letter separates every two counts.
    static String countKey(String word) {
        int[] count = new int[26];
        for (int i = 0; i < word.length(); i++) count[word.charAt(i) - 'a']++;
        StringBuilder key = new StringBuilder();
        for (int c = 0; c < 26; c++) {
            if (count[c] > 0) key.append((char) ('a' + c)).append(count[c]);
        }
        return key.toString();                                     // never use the int[] itself as a key
    }

    // Group by signature. Invariant: after each word, every group holds exactly the words seen so far
    // with that signature, in input order.
    static Collection<List<String>> groupBySignature(List<String> words) {
        Map<String, List<String>> groups = new HashMap<>();
        for (String w : words) groups.computeIfAbsent(countKey(w), k -> new ArrayList<>()).add(w);
        return groups.values();
    }

    // First character that occurs exactly once: count in one pass, then find it in a second pass.
    static int firstUnique(String s) {
        int[] count = new int[26];
        for (int i = 0; i < s.length(); i++) count[s.charAt(i) - 'a']++;
        for (int i = 0; i < s.length(); i++) if (count[s.charAt(i) - 'a'] == 1) return i;
        return -1;
    }

    // Longest common prefix by columns. Invariant: before column i, every string starts with
    // strs[0].substring(0, i).
    static String longestCommonPrefix(String[] strs) {
        String first = strs[0];
        for (int i = 0; i < first.length(); i++) {
            char c = first.charAt(i);
            for (int k = 1; k < strs.length; k++) {
                if (i == strs[k].length() || strs[k].charAt(i) != c) return first.substring(0, i);
            }
        }
        return first;
    }

    // Run-length compression in place: a char, then its run length if the run is longer than 1.
    // Invariant: chars[0..write) is the compressed form of chars[0..read), and write <= read.
    static int compress(char[] chars) {
        int write = 0, read = 0;
        while (read < chars.length) {
            char c = chars[read];
            int start = read;
            while (read < chars.length && chars[read] == c) read++;
            chars[write++] = c;
            int run = read - start;
            if (run > 1) {
                for (char d : Integer.toString(run).toCharArray()) chars[write++] = d;   // one char per digit
            }
        }
        return write;
    }
}
