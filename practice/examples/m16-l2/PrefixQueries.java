import java.util.*;

// Lesson 16.2 · Three prefix-driven questions on Rail Saathi data, each one walk to a prefix's node
// followed by a different exploration below it.
// Run: java --source 21 PrefixQueries.java
public class PrefixQueries {
    static final class Node {
        final Node[] next = new Node[26];
        boolean isWord;
    }

    static int visits;                                  // nodes entered by the wildcard search

    static void insert(Node root, String w) {
        Node n = root;
        for (int i = 0; i < w.length(); i++) {
            int c = w.charAt(i) - 'a';
            if (n.next[c] == null) n.next[c] = new Node();
            n = n.next[c];
        }
        n.isWord = true;
    }

    // Replace Words: the shortest stored root that starts word, or word itself if none does.
    static String shortestRoot(Node root, String word) {
        Node n = root;
        for (int i = 0; i < word.length(); i++) {
            n = n.next[word.charAt(i) - 'a'];
            if (n == null) return word;                  // fell off: no root starts the word
            if (n.isWord) return word.substring(0, i + 1);   // the first word end is the shortest root
        }
        return word;
    }

    // Wildcard search: '.' stands for any one letter. Collects every stored word that matches.
    static void matches(Node n, String pattern, int i, StringBuilder path, List<String> out) {
        visits++;
        if (i == pattern.length()) { if (n.isWord) out.add(path.toString()); return; }
        char p = pattern.charAt(i);
        for (char c = 'a'; c <= 'z'; c++) {
            if (p != '.' && p != c) continue;            // a letter follows one child, a dot tries all
            Node child = n.next[c - 'a'];
            if (child == null) continue;
            path.append(c);
            matches(child, pattern, i + 1, path, out);
            path.deleteCharAt(path.length() - 1);
        }
    }

    // The longest word whose every prefix is also a word; children from 'a' keep the smallest on ties.
    static String best = "";
    static void buildable(Node n, StringBuilder path) {
        if (path.length() > best.length()) best = path.toString();
        for (int c = 0; c < 26; c++) {
            Node child = n.next[c];
            if (child == null || !child.isWord) continue;  // only through word ends
            path.append((char) ('a' + c));
            buildable(child, path);
            path.deleteCharAt(path.length() - 1);
        }
    }

    public static void main(String[] args) {
        Node roots = new Node();
        for (String r : new String[]{"plat", "pl", "exp", "ex", "dep", "arr", "jn"}) insert(roots, r);
        StringBuilder shown = new StringBuilder();
        for (String w : "platform two express departs arriving junction late".split(" "))
            shown.append(shortestRoot(roots, w)).append(' ');
        System.out.println("display: " + shown.toString().trim());

        Node stations = new Node();
        for (String s : new String[]{"pune", "puri", "pali", "patna", "panvel", "pen", "pent"}) insert(stations, s);
        for (String pattern : new String[]{"p.n.", "pa...", "..n", "p..i", "....."}) {
            List<String> out = new ArrayList<>();
            visits = 0;
            matches(stations, pattern, 0, new StringBuilder(), out);
            System.out.println("\"" + pattern + "\" matches " + out + " (" + visits + " nodes entered)");
        }

        Node game = new Node();
        for (String w : new String[]{"a", "ar", "ara", "arak", "arakk", "arakko", "arakkon", "arakkona", "arakkonam",
                                     "b", "bh", "bhu", "bhuj", "bi", "bin", "bina", "bhopal"}) insert(game, w);
        buildable(game, new StringBuilder());
        System.out.println("longest name built one letter at a time: " + best);
    }
}
