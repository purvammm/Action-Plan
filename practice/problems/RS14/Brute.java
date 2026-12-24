import java.util.*;

class Brute {
    // A list of the distinct names (a set catches repeats). suggest filters every name, sorts the
    // matches with String.compareTo and keeps the first three. O(n * L + k log k) per call.
    private final List<String> names = new ArrayList<>();
    private final Set<String> seen = new HashSet<>();

    public Brute(String[] initial) {
        for (String name : initial) addStation(name);
    }

    public boolean addStation(String name) {
        if (!seen.add(name)) return false;
        names.add(name);
        return true;
    }

    public List<String> suggest(String prefix) {
        List<String> matches = new ArrayList<>();
        for (String name : names) if (name.startsWith(prefix)) matches.add(name);
        Collections.sort(matches);
        return new ArrayList<>(matches.subList(0, Math.min(3, matches.size())));
    }
}
