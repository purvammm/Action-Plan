import java.util.*;

class Brute {
    // Cut the words out character by character (no regular expressions), then join them backwards.
    public String reverseWords(String s) {
        List<String> words = new ArrayList<>();
        StringBuilder word = new StringBuilder();
        for (char c : (s + " ").toCharArray()) {
            if (c != ' ') word.append(c);
            else if (word.length() > 0) { words.add(word.toString()); word.setLength(0); }
        }
        Collections.reverse(words);
        return String.join(" ", words);
    }
}
