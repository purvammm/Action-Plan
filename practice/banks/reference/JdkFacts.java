// JdkFacts.java · checks every statement about JDK internals in the Java toolbox and the
// collections cheat sheet (src/content/reference.js) against the source of the JDK that runs it
// (lib/src.zip inside java.home). Each line prints "ok" when the quoted source text is present,
// or "MISSING" when it is not. Run it with JDK 21: java --source 21 JdkFacts.java
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;

public class JdkFacts {
    record Fact(String file, String claim, String... needles) {}

    static final List<Fact> FACTS = List.of(
        new Fact("java/util/HashMap.java", "HashMap starts with 16 buckets",
            "static final int DEFAULT_INITIAL_CAPACITY = 1 << 4;"),
        new Fact("java/util/HashMap.java", "HashMap's default load factor is 0.75",
            "static final float DEFAULT_LOAD_FACTOR = 0.75f;"),
        new Fact("java/util/HashMap.java", "hash() mixes the high 16 bits into the low ones",
            "(h = key.hashCode()) ^ (h >>> 16)"),
        new Fact("java/util/HashMap.java", "the bucket index is (n - 1) & hash",
            "tab[i = (n - 1) & hash]"),
        new Fact("java/util/HashMap.java", "a resize doubles the table",
            "newCap = oldCap << 1"),
        new Fact("java/util/HashMap.java", "adding to a bucket that holds 8 entries makes it a tree if the table has 64 buckets (a smaller table resizes instead); a resize turns a tree of 6 or fewer back into a list",
            "static final int TREEIFY_THRESHOLD = 8;", "Bins are converted to trees when adding an element to a\n     * bin with at least this many nodes.",
            "static final int MIN_TREEIFY_CAPACITY = 64;", "if (tab == null || (n = tab.length) < MIN_TREEIFY_CAPACITY)\n            resize();",
            "static final int UNTREEIFY_THRESHOLD = 6;", "The bin count threshold for untreeifying a (split) bin during a\n     * resize operation."),
        new Fact("java/util/HashMap.java", "the table resizes once the size passes capacity times the load factor",
            "if (++size > threshold)"),
        new Fact("java/util/HashMap.java", "a tree bin keeps the worst case at O(log n) when keys have distinct hashes or are Comparable",
            "of tree bins is worthwhile in providing worst-case O(log n)", "operations when keys either have distinct hashes or are"),
        new Fact("java/util/HashMap.java", "HashMap.newHashMap(n) presizes a map for n entries",
            "public static <K, V> HashMap<K, V> newHashMap(int numMappings)"),
        new Fact("java/util/HashMap.java", "iterating walks the whole bucket array, skipping empty buckets",
            "do {} while (index < t.length && (next = t[index++]) == null);"),
        new Fact("java/util/HashSet.java", "HashSet is a HashMap underneath",
            "map = new HashMap<>();"),
        new Fact("java/util/LinkedHashMap.java", "LinkedHashMap has an access-order constructor, moves an entry on get in that mode, and lets a subclass evict with removeEldestEntry",
            "boolean accessOrder) {", "if (accessOrder)\n            afterNodeAccess(e);", "protected boolean removeEldestEntry(Map.Entry<K,V> eldest) {"),
        new Fact("java/util/Stack.java", "Stack is a synchronised Vector",
            "public class Stack<E> extends Vector<E> {", "public synchronized E pop() {", "public synchronized E peek() {"),
        new Fact("java/util/NavigableMap.java", "floorKey and ceilingKey return null when no key qualifies",
            "or {@code null} if there is no such key"),
        new Fact("java/util/ArrayList.java", "ArrayList's first array has 10 slots; it then grows by half",
            "private static final int DEFAULT_CAPACITY = 10;", "oldCapacity >> 1           /* preferred growth */"),
        new Fact("java/util/ArrayList.java", "the first add replaces the shared empty array with 10 slots; the list stores references in an Object[]",
            "return elementData = new Object[Math.max(DEFAULT_CAPACITY, minCapacity)];", "transient Object[] elementData;"),
        new Fact("java/util/ArrayList.java", "Java 21's sequenced methods getLast, removeFirst and removeLast are defined on ArrayList",
            "public E getLast() {", "public E removeFirst() {", "public E removeLast() {"),
        new Fact("java/util/ArrayDeque.java", "ArrayDeque starts with 16 + 1 slots, grows by 2 + its size while small and by half from 64, and rejects null",
            "elements = new Object[16 + 1];", "int jump = (oldCapacity < 64) ? (oldCapacity + 2) : (oldCapacity >> 1);", "if (e == null)\n            throw new NullPointerException();"),
        new Fact("java/util/LinkedList.java", "LinkedList.get(i) walks from the nearer end",
            "if (index < (size >> 1)) {"),
        new Fact("java/util/PriorityQueue.java", "PriorityQueue starts with 11 slots and grows like ArrayDeque",
            "private static final int DEFAULT_INITIAL_CAPACITY = 11;", "oldCapacity < 64 ? oldCapacity + 2 : oldCapacity >> 1"),
        new Fact("java/util/PriorityQueue.java", "heapify sifts down from the last parent, and remove(Object) finds the element with a linear indexOf",
            "int n = size, i = (n >>> 1) - 1;", "private int indexOf(Object o) {"),
        new Fact("java/util/TreeMap.java", "TreeMap is a red-black tree",
            "A Red-Black tree based {@link NavigableMap} implementation."),
        new Fact("java/util/TreeSet.java", "TreeSet wraps a TreeMap",
            "this(new TreeMap<>(comparator));"),
        new Fact("java/util/Arrays.java", "Arrays.sort on a primitive array is dual-pivot quicksort; on objects it is TimSort",
            "DualPivotQuicksort.sort(a, 0, 0, a.length);", "ComparableTimSort.sort(a, 0, a.length, null, 0, 0);", "TimSort.sort(a, 0, a.length, c, null, 0, 0);"),
        new Fact("java/util/DualPivotQuicksort.java", "the primitive sort switches to heapsort when recursion gets too deep, so it is O(n log n) on all inputs",
            "heapSort(a, low, high);", "offers O(n log(n)) performance on all data sets"),
        new Fact("java/util/Arrays.java", "the object sort is stable",
            "This sort is guaranteed to be <i>stable</i>"),
        new Fact("java/util/TimSort.java", "TimSort needs far fewer than n log n comparisons on partly sorted input",
            "A stable, adaptive, iterative mergesort that requires far fewer than\n * n lg(n) comparisons when running on partially sorted arrays"),
        new Fact("java/util/Collections.java", "Collections.sort calls List.sort",
            "list.sort(null);"),
        new Fact("java/util/List.java", "List.sort copies to an array and calls Arrays.sort with the comparator",
            "Arrays.sort(a, (Comparator) c);"),
        new Fact("java/util/Arrays.java", "Arrays.asList wraps the array in a fixed-size list",
            "return new ArrayList<>(a);"),
        new Fact("java/util/AbstractList.java", "add on a list that does not support it throws UnsupportedOperationException",
            "public void add(int index, E element) {\n        throw new UnsupportedOperationException();"),
        new Fact("java/util/ImmutableCollections.java", "List.of lists reject null even in contains and indexOf",
            "public int indexOf(Object o) {\n            Objects.requireNonNull(o);"),
        new Fact("java/lang/Integer.java", "the Integer cache covers -128 to 127 unless java.lang.Integer.IntegerCache.high raises the top",
            "static final int low = -128;", "int h = 127;", "\"java.lang.Integer.IntegerCache.high\""),
        new Fact("java/lang/String.java", "substring copies the characters it keeps",
            "return isLatin1() ? StringLatin1.newString(value, beginIndex, subLen)"),
        new Fact("java/lang/String.java", "String caches its hash code after the first call",
            "private int hash; // Default to 0", "if (h == 0 && !hashIsZero) {"),
        new Fact("java/lang/StringLatin1.java", "the copy is Arrays.copyOfRange",
            "return new String(Arrays.copyOfRange(val, index, index + len),"),
        new Fact("java/lang/AbstractStringBuilder.java", "StringBuilder grows to twice its length plus 2",
            "int length = ArraysSupport.newLength(oldLength, growth, oldLength + (2 << coder));"),
        new Fact("java/util/Scanner.java", "Scanner reads through a 1 024-character buffer and matches each number against a regular expression",
            "private static final int BUFFER_SIZE = 1024;", "String s = next(integerPattern());"),
        new Fact("java/io/PrintWriter.java", "new PrintWriter(System.out) writes into a BufferedWriter, which only reaches the stream when flushed",
            "public PrintWriter(OutputStream out) {\n        this(out, false);",
            "this(new BufferedWriter(new OutputStreamWriter(out, charset)), autoFlush);"),
        new Fact("java/lang/Math.java", "Math.abs(int) is a plain negation, so abs(Integer.MIN_VALUE) stays negative",
            "return (a < 0) ? -a : a;"),
        new Fact("java/lang/Thread.java", "a thread's requested stack size may be ignored on some platforms",
            "parameter may have no effect whatsoever.")
    );

    public static void main(String[] args) throws IOException {
        Path zip = Path.of(System.getProperty("java.home"), "lib", "src.zip");
        System.out.println("Java " + Runtime.version().feature() + " source: " + (Files.exists(zip) ? "found" : "missing"));
        Map<String, String> cache = new HashMap<>();
        int missing = 0;
        try (ZipFile z = new ZipFile(zip.toFile())) {
            for (Fact f : FACTS) {
                String text = cache.computeIfAbsent(f.file(), name -> read(z, "java.base/" + name));
                boolean ok = text != null && Arrays.stream(f.needles()).allMatch(text::contains);
                if (!ok) missing++;
                System.out.println((ok ? "ok      " : "MISSING ") + f.file() + ": " + f.claim());
            }
        }
        System.out.println(missing == 0 ? "all " + FACTS.size() + " statements found in the source" : missing + " statement(s) not found");
    }

    static String read(ZipFile z, String name) {
        try {
            ZipEntry e = z.getEntry(name);
            if (e == null) return null;
            try (InputStream in = z.getInputStream(e)) { return new String(in.readAllBytes(), StandardCharsets.UTF_8); }
        } catch (IOException ex) { return null; }
    }
}
