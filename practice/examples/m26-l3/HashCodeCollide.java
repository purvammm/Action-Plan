import java.util.HashSet;
import java.util.Set;

public class HashCodeCollide {
    public static void main(String[] args) {
        System.out.println("Aa".hashCode() + " " + "BB".hashCode());
        // Any mix of the blocks "Aa" and "BB" collides: s[0]*31 + s[1] is 65*31 + 97 = 66*31 + 66.
        Set<Integer> codes = new HashSet<>();
        String[] blocks = {"Aa", "BB"};
        for (int mask = 0; mask < 8; mask++) {
            StringBuilder sb = new StringBuilder();
            for (int b = 0; b < 3; b++) sb.append(blocks[(mask >> b) & 1]);
            codes.add(sb.toString().hashCode());
        }
        System.out.println("8 different strings, distinct hash codes: " + codes.size());
    }
}
