// Mirror of the trie-uf/trie engine (src/app/widgets/trie-uf.js): a trie of lowercase words built
// word by word (LeetCode 208), then a prefix query that walks down the prefix and collects every
// word below it in alphabetical order. A trie node is recorded by the prefix it stands for ("" for
// the root). The hidden flag "added" says whether the pass of the loop just created the node; it is
// set and cleared on // @step lines only.
// Check: node tools/verify-widgets.mjs --only trie-uf/trie
import java.util.*;

class Trie {
    static boolean added;

    public static void main(String[] args) throws Exception {
        Steps.run(args, in -> {
            added = false;
            buildAndQuery(in.strings("words"), in.str("query"));
        });
    }

    // @code-start
    static class TrieNode {
        TrieNode[] next = new TrieNode[26];
        boolean isEnd;
    }

    static List<String> buildAndQuery(String[] words, String query) {
        TrieNode root = new TrieNode();
        Steps.after("Start with an empty root", "node", "", "isEnd", root.isEnd); // @step
        for (String word : words) {
            insert(root, word);
        }
        return startsWith(root, query);
    }

    static void insert(TrieNode root, String word) {
        TrieNode node = root;
        for (int i = 0; i < word.length(); i++) {
            char c = word.charAt(i);
            if (node.next[c - 'a'] == null) {
                node.next[c - 'a'] = new TrieNode();
                added = true; // @step
            }
            node = node.next[c - 'a'];
            Steps.after("Walk down, adding missing nodes", "word", word, "i", i, "c", c, "node", word.substring(0, i + 1), "isEnd", node.isEnd, "added", added); added = false; // @step
        }
        node.isEnd = true;
        Steps.after("Mark the end of the word", "word", word, "node", word, "isEnd", node.isEnd); // @step
    }

    static List<String> startsWith(TrieNode root, String query) {
        List<String> matches = new ArrayList<>();
        TrieNode node = root;
        for (int i = 0; i < query.length(); i++) {
            char c = query.charAt(i);
            node = node.next[c - 'a'];
            Steps.after("Walk down the prefix", "query", query, "i", i, "c", c, "node", node == null ? null : query.substring(0, i + 1), "isEnd", node == null ? null : node.isEnd, "matches", matches); // @step
            if (node == null) {
                Steps.before("Stop: no word has this prefix", "query", query, "matches", matches); // @step
                return matches;
            }
        }
        collect(node, new StringBuilder(query), matches);
        Steps.before("Return the matches", "query", query, "matches", matches); // @step
        return matches;
    }

    static void collect(TrieNode node, StringBuilder path, List<String> matches) {
        if (node.isEnd) {
            matches.add(path.toString());
            Steps.after("Collect every word below the prefix", "node", path.toString(), "isEnd", node.isEnd, "matches", matches); // @step
        }
        for (char c = 'a'; c <= 'z'; c++) {
            TrieNode child = node.next[c - 'a'];
            if (child != null) {
                path.append(c);
                collect(child, path, matches);
                path.deleteCharAt(path.length() - 1);
            }
        }
    }
    // @code-end
}
