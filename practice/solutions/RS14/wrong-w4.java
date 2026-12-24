// Wrong version w4 of RS14: Filtering and sorting every name on each call (generated from the reference by tools/run-java.mjs)
import java.util.*;

class StationIndex {
    private final List<String> names = new ArrayList<>();
    private final Set<String> seen = new HashSet<>();

    public StationIndex(String[] initial) {
        for (String name : initial) if (seen.add(name)) names.add(name);
    }

    public boolean addStation(String name) {
        if (!seen.add(name)) return false;
        names.add(name);
        return true;
    }

    public List<String> suggest(String prefix) {
        List<String> matches = new ArrayList<>();
        for (String name : names) if (name.startsWith(prefix)) matches.add(name);   // every name, every call
        Collections.sort(matches);
        return new ArrayList<>(matches.subList(0, Math.min(3, matches.size())));
    }
}
