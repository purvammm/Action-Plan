// What-if check: which "spaces" do split("\\s+"), strip() and trim() treat as white space?
// EM SPACE is U+2003; NO-BREAK SPACE (common in text pasted from web pages) is U+00A0.
public class Whitespace {
    public static void main(String[] args) {
        String em = "Pune\u2003Surat", nbsp = "Pune\u00A0Surat";
        System.out.println("em space:  split(\"\\\\s+\") " + em.split("\\s+").length
                + " part(s), split(\"(?U)\\\\s+\") " + em.split("(?U)\\s+").length
                + ", isWhitespace " + Character.isWhitespace('\u2003'));
        System.out.println("no-break:  split(\"\\\\s+\") " + nbsp.split("\\s+").length
                + " part(s), split(\"(?U)\\\\s+\") " + nbsp.split("(?U)\\s+").length
                + ", isWhitespace " + Character.isWhitespace('\u00A0')
                + ", isSpaceChar " + Character.isSpaceChar('\u00A0'));
        String padded = "\u00A0Pune\u00A0";
        System.out.println("no-break padding: trim() length " + padded.trim().length()
                + ", strip() length " + padded.strip().length());
    }
}
