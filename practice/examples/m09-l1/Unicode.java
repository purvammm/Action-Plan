import java.text.BreakIterator;
import java.text.Normalizer;

// char is a UTF-16 code unit, not a "character". Every non-ASCII text below is written as a
// Unicode escape, and the program prints only ASCII, so the output is the same on any console.
public class Unicode {
    public static void main(String[] args) {
        // A Rail Saathi notice: the train emoji U+1F686 needs two chars (a surrogate pair).
        String notice = "Train \uD83D\uDE86 at 9";
        System.out.println("length() = " + notice.length()
                + ", codePointCount = " + notice.codePointCount(0, notice.length()));
        System.out.printf("charAt(6) = U+%04X, a high surrogate: %b%n",
                (int) notice.charAt(6), Character.isHighSurrogate(notice.charAt(6)));
        System.out.printf("codePointAt(6) = U+%X, Character.charCount = %d%n",
                notice.codePointAt(6), Character.charCount(notice.codePointAt(6)));

        // Reversing: StringBuilder.reverse keeps a surrogate pair together; a char-by-char
        // reverse swaps its two halves, which leaves an invalid string.
        String sbReversed = new StringBuilder(notice).reverse().toString();
        char[] a = notice.toCharArray();
        for (int i = 0, j = a.length - 1; i < j; i++, j--) { char t = a[i]; a[i] = a[j]; a[j] = t; }
        String charReversed = new String(a);
        System.out.println("StringBuilder.reverse keeps the emoji: " + sbReversed.contains("\uD83D\uDE86"));
        System.out.println("char-by-char reverse keeps the emoji: " + charReversed.contains("\uD83D\uDE86"));

        // Two spellings of the same visible letter: one code point, or e plus a combining accent.
        String composed = "Caf\u00E9", decomposed = "Cafe\u0301";
        System.out.println("equals: " + composed.equals(decomposed)
                + ", lengths " + composed.length() + " and " + decomposed.length()
                + ", equal after NFC: " + Normalizer.normalize(decomposed, Normalizer.Form.NFC).equals(composed));
        System.out.println("user-perceived characters in each: " + graphemes(composed) + " and " + graphemes(decomposed));

        // Digits from other scripts: Devanagari five, U+096B.
        char five = '\u096B';
        System.out.println("Character.isDigit(U+096B) = " + Character.isDigit(five)
                + ", Character.digit = " + Character.digit(five, 10)
                + ", c - '0' = " + (five - '0'));
        // Integer.parseInt reads digits with Character.digit, so Devanagari "50" parses too.
        System.out.println("Integer.parseInt(U+096B U+0966) = " + Integer.parseInt("\u096B\u0966"));
    }

    static int graphemes(String s) {
        BreakIterator it = BreakIterator.getCharacterInstance();
        it.setText(s);
        int count = 0;
        while (it.next() != BreakIterator.DONE) count++;
        return count;
    }
}
