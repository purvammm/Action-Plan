// SourceFactsB.java · checks the JDK-source claims of the "Questions B" bank
// (src/content/questions/choosing.js, proofs.js and testing.js) against the JDK's own src.zip.
// A fact passes when every snippet occurs in the file (comment stars and runs of white space are
// ignored when matching).
// Run:  java --source 21 SourceFactsB.java                      (uses <java.home>/lib/src.zip)
//       java --source 21 SourceFactsB.java /path/to/src.zip     (another JDK's sources)
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.ZipFile;

public class SourceFactsB {
    record Fact(String id, String file, String questions, String... snippets) {}
    static final String U = "java.base/java/util/", L = "java.base/java/lang/";

    static final List<Fact> FACTS = List.of(
        new Fact("indexof-simple-scan", L + "StringLatin1.java", "ch-string-search",
            "@IntrinsicCandidate public static int indexOf(byte[] value, int valueCount, byte[] str, int strCount, int fromIndex) {",
            "// Look for first character.", "// Found first character, now look at the rest of value",
            "for (int k = 1; j < end && value[j] == str[k]; j++, k++);"),
        new Fact("intrinsic-candidate-meaning", "java.base/jdk/internal/vm/annotation/IntrinsicCandidate.java", "ch-string-search",
            "It indicates that an annotated method may be (but is not guaranteed to be) intrinsified by the HotSpot VM.",
            "A method is intrinsified if the HotSpot VM replaces the annotated method with hand-written assembly and/or hand-written compiler IR"),
        new Fact("indexof-dispatch", L + "String.java", "ch-string-search",
            "return isLatin1() ? StringLatin1.indexOf(value, str.value) : StringUTF16.indexOf(value, str.value);"),
        new Fact("contains-is-indexof", L + "String.java", "ch-string-search",
            "public boolean contains(CharSequence s) { return indexOf(s.toString()) >= 0; }"),
        new Fact("format-default-locale", L + "String.java", "te-output-format",
            "public static String format(String format, Object... args) { return new Formatter().format(format, args).toString(); }"),
        new Fact("formatter-locale", U + "Formatter.java", "te-output-format",
            "public Formatter() { this(Locale.getDefault(Locale.Category.FORMAT), new StringBuilder()); }"),
        new Fact("random-same-seed", U + "Random.java", "te-stress-test te-generator",
            "If two instances of {@code Random} are created with the same seed, and the same sequence of method calls is made for each, they will generate and return identical sequences of numbers.",
            "Java implementations must use all the algorithms shown here for the class {@code Random}, for the sake of absolute portability of Java code."),
        new Fact("shuffle-fisher-yates", U + "Collections.java", "ch-randomisation",
            "for (int i=size; i>1; i--) swap(list, i-1, rnd.nextInt(i));",
            "All permutations occur with equal likelihood assuming that the source of randomness is fair."),
        new Fact("arraylist-contains-scans", U + "ArrayList.java", "te-tle",
            "public boolean contains(Object o) { return indexOf(o) >= 0; }",
            "for (int i = start; i < end; i++) { if (o.equals(es[i])) { return i; } }"),
        new Fact("arraylist-remove-shifts", U + "ArrayList.java", "te-tle",
            "if ((newSize = size - 1) > i) System.arraycopy(es, i + 1, es, i, newSize - i);"),
        new Fact("pq-remove-object-scans", U + "PriorityQueue.java", "ch-heap-or-treemap",
            "private int indexOf(Object o) { if (o != null) { final Object[] es = queue; for (int i = 0, n = size; i < n; i++) if (o.equals(es[i])) return i; } return -1; }"),
        new Fact("lhm-access-order", U + "LinkedHashMap.java", "te-design-tests",
            "protected boolean removeEldestEntry(Map.Entry<K,V> eldest) { return false; }",
            "most-recently (<i>access-order</i>).  This kind of map is well-suited to building LRU caches."),
        new Fact("treemap-first-last", U + "TreeMap.java", "ch-heap-or-treemap ch-window-maximum",
            "public K firstKey() { return key(getFirstEntry()); }", "public K lastKey() { return key(getLastEntry()); }")
    );

    static String norm(String s) { return s.replaceAll("(?m)^\\s*\\*", " ").replaceAll("\\s+", " ").replace("( ", "(").replace(" )", ")").trim(); }

    public static void main(String[] args) throws Exception {
        Path zip = args.length > 0 ? Path.of(args[0]) : Path.of(System.getProperty("java.home"), "lib", "src.zip");
        if (!Files.exists(zip)) { System.out.println("no src.zip at " + zip); System.exit(2); }
        Map<String, String> cache = new HashMap<>();
        int ok = 0, bad = 0;
        try (ZipFile z = new ZipFile(zip.toFile())) {
            for (Fact f : FACTS) {
                String text = cache.computeIfAbsent(f.file(), name -> {
                    try { var e = z.getEntry(name); return e == null ? null : norm(new String(z.getInputStream(e).readAllBytes(), StandardCharsets.UTF_8)); }
                    catch (Exception ex) { return null; }
                });
                List<String> missing = new ArrayList<>();
                for (String s : f.snippets()) if (text == null || !text.contains(norm(s))) missing.add(s);
                if (missing.isEmpty()) { ok++; System.out.println("ok      " + f.id() + "  (" + f.questions() + ")"); }
                else { bad++; System.out.println("MISSING " + f.id() + " in " + f.file() + ": " + missing); }
            }
        }
        System.out.println(ok + " facts confirmed, " + bad + " missing");
        System.out.println("[varies] sources read from " + zip);
        if (bad > 0) System.exit(1);
    }
}
