import java.util.*;

class Brute {
    // For every prefix, filter all products, sort the matches and keep the first three.
    // O(m * (n * L + n log n)) for m typed letters and n products.
    public List<List<String>> suggestedProducts(String[] products, String searchWord) {
        List<List<String>> result = new ArrayList<>();
        for (int i = 1; i <= searchWord.length(); i++) {
            String prefix = searchWord.substring(0, i);
            List<String> matches = new ArrayList<>();
            for (String p : products) if (p.startsWith(prefix)) matches.add(p);
            Collections.sort(matches);
            result.add(new ArrayList<>(matches.subList(0, Math.min(3, matches.size()))));
        }
        return result;
    }
}
