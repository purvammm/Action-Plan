import java.util.*;

// Lesson 16.2 · The first three names below a prefix, found depth-first with children from 'a' to 'z'.
// Run: java --source 21 FirstThree.java
public class FirstThree {
    static final class Node { final Node[] next = new Node[26]; boolean isWord; }

    static void collect(Node n, StringBuilder path, int k, List<String> out) {
        if (out.size() == k) return;
        if (n.isWord) out.add(path.toString());              // a name before the names that extend it
        for (char c = 'a'; c <= 'z'; c++) {
            Node child = n.next[c - 'a'];
            if (child == null) continue;
            path.append(c);
            collect(child, path, k, out);
            path.deleteCharAt(path.length() - 1);
        }
    }

    public static void main(String[] args) {
        Node root = new Node();
        for (String s : new String[]{"kottayam", "kota", "kotdwar", "kotkapura", "kozhikode"}) {
            Node n = root;
            for (char ch : s.toCharArray()) { int c = ch - 'a'; if (n.next[c] == null) n.next[c] = new Node(); n = n.next[c]; }
            n.isWord = true;
        }
        Node n = root;
        for (char ch : "kot".toCharArray()) n = n.next[ch - 'a'];
        List<String> out = new ArrayList<>();
        collect(n, new StringBuilder("kot"), 3, out);
        System.out.println(out);
    }
}
