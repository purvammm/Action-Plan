// Wrong version w4 of P1268: Breaking out when the prefix leaves the trie (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    private static final class Node {
        final Node[] next = new Node[26];
        final List<String> top = new ArrayList<>(3);    // the three smallest products with this prefix
    }

    public List<List<String>> suggestedProducts(String[] products, String searchWord) {
        String[] sorted = products.clone();
        Arrays.sort(sorted);                               // insert in increasing order
        Node root = new Node();
        for (String product : sorted) {
            Node node = root;
            for (int i = 0; i < product.length(); i++) {
                int c = product.charAt(i) - 'a';
                if (node.next[c] == null) node.next[c] = new Node();
                node = node.next[c];
                if (node.top.size() < 3) node.top.add(product);   // the first three to arrive are the smallest
            }
        }
        // Invariant: after the letters searchWord[0..i] are typed, node is the trie node of that
        // prefix, or null once the prefix has left the trie, and its list is the answer for it.
        List<List<String>> result = new ArrayList<>();
        Node node = root;
        for (int i = 0; i < searchWord.length(); i++) {
            node = node.next[searchWord.charAt(i) - 'a'];
            if (node == null) break;                     // stops adding lists
            result.add(node.top);
        }
        return result;
    }
}
