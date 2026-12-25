import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

// The key under which spellings meet: lower case, Devanagari read as Roman letters, long vowels and
// doubled letters folded. The same function runs on every indexed phrase and on every typed prefix,
// so "पनीर", "Paneer" and "paneer" all become "panir".
final class Hinglish {
    private static final String CONS = "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह";
    private static final String[] CONS_ROMAN = { "k", "kh", "g", "gh", "n", "ch", "chh", "j", "jh", "n", "t", "th", "d", "dh", "n",
            "t", "th", "d", "dh", "n", "p", "ph", "b", "bh", "m", "y", "r", "l", "v", "sh", "sh", "s", "h" };
    private static final String VOWELS = "अआइईउऊएऐओऔ", SIGNS = "ािीुूेैोौ";
    private static final String[] VOWEL_ROMAN = { "a", "aa", "i", "ee", "u", "oo", "e", "ai", "o", "au" };
    private static final char VIRAMA = '्', ANUSVARA = 'ं', CHANDRABINDU = 'ँ', NUKTA = '़';

    static String key(String typed) {
        String roman = devanagariToRoman(typed.toLowerCase(Locale.ROOT).strip());
        var b = new StringBuilder();
        for (char c : roman.toCharArray())
            if ((c >= 'a' && c <= 'z') || (c >= '0' && c <= '9')) b.append(c);
            else if (c == ' ' && b.length() > 0 && b.charAt(b.length() - 1) != ' ') b.append(' ');
        String s = b.toString().replace("ee", "i").replace("oo", "u");
        var out = new StringBuilder();          // fold doubled letters: tikka -> tika, masaala -> masala
        for (char c : s.toCharArray()) if (out.length() == 0 || out.charAt(out.length() - 1) != c || c == ' ') out.append(c);
        return out.toString();
    }

    // Rule-based reading of Devanagari, enough for dish names. A consonant carries the vowel "a" unless a
    // vowel sign or a virama follows; that "a" is dropped at the end of a word, and between a vowel and a
    // consonant that has a vowel (बिरयानी: bi-ra-yaa-nee becomes biryaanee). Simplified schwa deletion.
    static String devanagariToRoman(String s) {
        var out = new StringBuilder();
        for (String word : s.split(" ", -1)) {
            List<String[]> syl = new ArrayList<>();   // { consonant, vowel, "a" if inherent }
            for (int i = 0; i < word.length(); i++) {
                char c = word.charAt(i);
                int k = CONS.indexOf(c), v = VOWELS.indexOf(c);
                if (k >= 0) {
                    char next = i + 1 < word.length() ? word.charAt(i + 1) : 0;
                    if (next == NUKTA) { i++; next = i + 1 < word.length() ? word.charAt(i + 1) : 0; }
                    int sign = SIGNS.indexOf(next);
                    if (sign >= 0) { syl.add(new String[] { CONS_ROMAN[k], VOWEL_ROMAN[sign + 1], "" }); i++; }
                    else if (next == VIRAMA) { syl.add(new String[] { CONS_ROMAN[k], "", "" }); i++; }
                    else syl.add(new String[] { CONS_ROMAN[k], "a", "a" });
                } else if (v >= 0) syl.add(new String[] { "", VOWEL_ROMAN[v], "" });
                else if (c == ANUSVARA || c == CHANDRABINDU) syl.add(new String[] { "n", "", "" });
                else syl.add(new String[] { String.valueOf(c), "", "" });
            }
            for (int i = syl.size() - 1; i >= 0; i--) {          // right to left, as the rule needs
                if (!syl.get(i)[2].equals("a")) continue;
                boolean last = i == syl.size() - 1;
                boolean between = i > 0 && !syl.get(i - 1)[1].isEmpty() && !last && !syl.get(i + 1)[1].isEmpty();
                if ((last && syl.size() > 1) || between) syl.get(i)[1] = "";
            }
            if (out.length() > 0) out.append(' ');
            for (String[] x : syl) out.append(x[0]).append(x[1]);
        }
        return out.toString();
    }
}
