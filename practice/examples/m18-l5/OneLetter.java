import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

// Lesson 18.5: two ways to find the edges of a word graph (words joined when they differ in exactly
// one letter). Comparing every pair costs about N^2 / 2 comparisons; trying the 25 * L one-letter
// changes of each word and looking them up in a HashSet costs N * 25 * L lookups. Both find the
// same edges. The dictionary is random but fixed (seed 18), so the counts never change.
// Run:  java --source 21 OneLetter.java
public class OneLetter {
    static boolean oneApart(String a, String b) {
        int diff = 0;
        for (int i = 0; i < a.length() && diff < 2; i++) if (a.charAt(i) != b.charAt(i)) diff++;
        return diff == 1;
    }

    public static void main(String[] args) {
        int n = 5000, len = 4;
        Random rnd = new Random(18);
        Set<String> dict = new HashSet<>();
        String letters = "aeilmnorst";                         // ten letters, so many words are close
        while (dict.size() < n) {
            StringBuilder w = new StringBuilder();
            for (int i = 0; i < len; i++) w.append(letters.charAt(rnd.nextInt(letters.length())));
            dict.add(w.toString());
        }
        List<String> words = new ArrayList<>(dict);

        long pairs = 0, pairEdges = 0;
        for (int i = 0; i < words.size(); i++)
            for (int j = i + 1; j < words.size(); j++) {
                pairs++;
                if (oneApart(words.get(i), words.get(j))) pairEdges++;
            }

        long lookups = 0, found = 0;
        for (String w : words) {
            char[] c = w.toCharArray();
            for (int i = 0; i < len; i++) {
                char keep = c[i];
                for (char ch = 'a'; ch <= 'z'; ch++) {
                    if (ch == keep) continue;
                    c[i] = ch;
                    lookups++;
                    if (dict.contains(new String(c))) found++;
                }
                c[i] = keep;
            }
        }
        System.out.println(n + " words of " + len + " letters");
        System.out.println("every pair:        " + pairs + " comparisons, " + pairEdges + " edges");
        System.out.println("one-letter changes: " + lookups + " lookups, " + found / 2 + " edges (each found from both ends)");
    }
}
