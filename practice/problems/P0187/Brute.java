import java.util.*;

class Brute {
    // Count every 10-letter substring as a String and report those seen at least twice.
    public List<String> findRepeatedDnaSequences(String s) {
        Map<String, Integer> count = new HashMap<>();
        for (int i = 0; i + 10 <= s.length(); i++) count.merge(s.substring(i, i + 10), 1, Integer::sum);
        List<String> result = new ArrayList<>();
        for (Map.Entry<String, Integer> e : count.entrySet()) if (e.getValue() >= 2) result.add(e.getKey());
        return result;
    }
}
