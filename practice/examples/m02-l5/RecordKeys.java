import java.util.*;

// Lesson 2.5 · a record is a small immutable class whose equals, hashCode and toString come from
// its components, so two records with equal components find each other in a HashMap or HashSet.
public class RecordKeys {
    record Berth(String coach, int number) {}

    record Fare(int paise) {
        Fare {                                         // compact constructor: validate, then assign
            if (paise < 0) throw new IllegalArgumentException("negative fare: " + paise);
        }
    }

    record Route(int[] stops) {}                       // an array component: equality by reference

    public static void main(String[] args) {
        Map<Berth, Integer> requests = new HashMap<>();
        requests.merge(new Berth("B2", 34), 1, Integer::sum);
        requests.merge(new Berth("B2", 34), 1, Integer::sum);   // a different object, an equal key
        requests.merge(new Berth("S1", 7), 1, Integer::sum);
        System.out.println("requests for B2/34: " + requests.get(new Berth("B2", 34)) + ", keys: " + requests.size());
        System.out.println("toString: " + new Berth("B2", 34) + ", equal hash codes: "
                + (new Berth("B2", 34).hashCode() == new Berth("B2", 34).hashCode()));

        // The same idea with int[] keys fails: arrays use identity for equals and hashCode.
        Set<int[]> arrays = new HashSet<>();
        arrays.add(new int[]{2, 34});
        System.out.println("int[] key found again: " + arrays.contains(new int[]{2, 34}));

        // A record is only as immutable as its components.
        System.out.println("Route equal to an equal Route: " + new Route(new int[]{1, 2}).equals(new Route(new int[]{1, 2})));

        try {
            new Fare(-50);
        } catch (IllegalArgumentException e) {
            System.out.println("new Fare(-50) threw: " + e.getMessage());
        }
    }
}
