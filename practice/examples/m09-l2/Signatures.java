import java.util.*;

// Rail Saathi's station search catches swapped letters ("Itrasi" typed for "Itarsi"): two names
// that use the same letters the same number of times share a signature, so a typo with swapped
// letters lands in the same group as the real name.
public class Signatures {
    public static void main(String[] args) {
        String[][] pairs = {{"Itarsi", "Itrasi"}, {"Anand", "Nanda"}, {"Surat", "Sural"}, {"Ajmer", "Ajmeer"}};
        for (String[] p : pairs) {
            System.out.println("isAnagram(" + p[0] + ", " + p[1] + ") = " + isAnagram(p[0], p[1]));
        }

        List<String> typed = List.of("Satna", "Itarsi", "Surat", "Sanat", "Itrasi", "Ratlam", "Ratlma", "Agra");
        Map<String, List<String>> groups = new LinkedHashMap<>();    // keeps first-seen order for printing
        for (String name : typed) {
            groups.computeIfAbsent(countKey(name), k -> new ArrayList<>()).add(name);
        }
        for (Map.Entry<String, List<String>> e : groups.entrySet()) {
            String any = e.getValue().get(0);
            System.out.printf("%-12s sorted %-7s %s%n", e.getKey(), sortedKey(any), e.getValue());
        }
    }

    // One pass with 26 counters: +1 for s, -1 for t; anagrams leave every counter at 0.
    static boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;
        int[] count = new int[26];
        for (int i = 0; i < s.length(); i++) {
            count[Character.toLowerCase(s.charAt(i)) - 'a']++;
            count[Character.toLowerCase(t.charAt(i)) - 'a']--;
        }
        for (int c : count) if (c != 0) return false;
        return true;
    }

    // Signature by counting, O(L + 26): each letter that occurs, followed by its count.
    // A letter always separates two counts, so different counts never give the same key.
    static String countKey(String word) {
        int[] count = new int[26];
        for (char c : word.toCharArray()) count[Character.toLowerCase(c) - 'a']++;
        StringBuilder key = new StringBuilder();
        for (int i = 0; i < 26; i++) {
            if (count[i] > 0) key.append((char) ('a' + i)).append(count[i]);
        }
        return key.toString();
    }

    // Signature by sorting, O(L log L): the letters in order.
    static String sortedKey(String word) {
        char[] letters = word.toLowerCase().toCharArray();
        Arrays.sort(letters);
        return new String(letters);
    }
}
