// Lesson 16.2 · Replacing a word by its shortest stored root: when may the walk stop?
// Run: java --source 21 RootBug.java
public class RootBug {
    static final class Node { final Node[] next = new Node[26]; boolean isWord; }

    static String root(Node trie, String word, boolean buggy) {
        Node n = trie;
        String found = word;
        for (int i = 0; i < word.length(); i++) {
            n = n.next[word.charAt(i) - 'a'];
            if (n == null) break;
            if (n.isWord) {
                found = word.substring(0, i + 1);
                if (!buggy) return found;                     // the line under test: stop at the first root
            }
        }
        return found;
    }

    public static void main(String[] args) {
        Node trie = new Node();
        for (String r : new String[]{"plat", "pl", "exp", "ex"}) {
            Node n = trie;
            for (char ch : r.toCharArray()) { int c = ch - 'a'; if (n.next[c] == null) n.next[c] = new Node(); n = n.next[c]; }
            n.isWord = true;
        }
        System.out.println("buggy: " + root(trie, "platform", true) + " " + root(trie, "express", true));
        System.out.println("fixed: " + root(trie, "platform", false) + " " + root(trie, "express", false));
    }
}
