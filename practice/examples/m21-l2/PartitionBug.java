import java.util.*;

// Lesson 21.2 · Try it: the block end must only grow.
public class PartitionBug {
    static List<String> blocks(String rake, boolean useMax) {
        int[] last = new int[26];
        for (int i = 0; i < rake.length(); i++) last[rake.charAt(i) - 'A'] = i;
        List<String> out = new ArrayList<>();
        int start = 0, end = 0;
        for (int i = 0; i < rake.length(); i++) {
            int c = rake.charAt(i) - 'A';
            end = useMax ? Math.max(end, last[c]) : last[c];
            if (i == end) {
                out.add(rake.substring(start, i + 1));
                start = i + 1;
            }
        }
        return out;
    }

    public static void main(String[] args) {
        String rake = "KLKMPQPRSTRUVUV";
        System.out.println("end = last[c]:                " + String.join(" | ", blocks(rake, false)));
        System.out.println("end = Math.max(end, last[c]): " + String.join(" | ", blocks(rake, true)));
    }
}
