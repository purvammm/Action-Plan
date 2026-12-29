package in.rasoirush.catalogue;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** How search sees text: lower case, accents removed ("Café" matches "cafe"), Hinglish synonyms added. */
final class SearchText {

    /** Words customers type for a product word, so "dahi" finds curd and "chawal" finds rice. */
    private static final Map<String, List<String>> SYNONYMS = Map.ofEntries(
            Map.entry("milk", List.of("doodh")), Map.entry("curd", List.of("dahi")),
            Map.entry("rice", List.of("chawal")), Map.entry("atta", List.of("gehun", "flour")),
            Map.entry("butter", List.of("makhan")), Map.entry("sugar", List.of("cheeni")),
            Map.entry("salt", List.of("namak")), Map.entry("jaggery", List.of("gur")),
            Map.entry("dal", List.of("lentils")), Map.entry("coffee", List.of("kaapi")),
            Map.entry("chai", List.of("tea")), Map.entry("chips", List.of("wafers")),
            Map.entry("cola", List.of("soft drink")), Map.entry("paneer", List.of("cottage cheese")),
            Map.entry("bread", List.of("double roti")), Map.entry("ghee", List.of("clarified butter")));

    private SearchText() {
    }

    /** "Café  Pahadi" becomes "cafe pahadi": decomposed, accents dropped, punctuation as spaces. */
    static String normalise(String text) {
        String decomposed = Normalizer.normalize(text, Normalizer.Form.NFKD);
        StringBuilder out = new StringBuilder(decomposed.length());
        boolean pendingSpace = false;
        for (int i = 0; i < decomposed.length(); i++) {
            char c = decomposed.charAt(i);
            if (Character.getType(c) == Character.NON_SPACING_MARK) {
                continue;                                     // the accent of é, the tilde of ñ
            }
            if (Character.isLetterOrDigit(c)) {
                if (pendingSpace && !out.isEmpty()) {
                    out.append(' ');
                }
                out.append(Character.toLowerCase(c));
                pendingSpace = false;
            } else {
                pendingSpace = true;
            }
        }
        return out.toString();
    }

    /** The normalised name first, then each word of it with its synonyms, then the category. */
    static List<String> terms(Product product) {
        String name = normalise(product.name());
        List<String> terms = new ArrayList<>();
        terms.add(name);
        for (String word : name.split(" ")) {
            terms.add(word);
            for (String synonym : SYNONYMS.getOrDefault(word, List.of())) {
                terms.add(normalise(synonym));
            }
        }
        terms.add(normalise(product.category()));
        return List.copyOf(terms);
    }

    /** A product matches when its name contains the query or one of its terms starts with it. */
    static boolean matches(List<String> terms, String query) {
        if (terms.getFirst().contains(query)) {
            return true;
        }
        for (String term : terms) {
            if (term.startsWith(query)) {
                return true;
            }
        }
        return false;
    }
}
