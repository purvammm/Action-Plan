import java.util.*;

// Lesson 21.2 · A goods rake's wagons are marked with destination codes, one letter per wagon. The
// yard cuts the rake into as many blocks as possible such that all the wagons for one destination
// end up in the same block. Greedy: a block must reach at least the last wagon of every
// destination it contains, so cut as soon as the scan reaches that point.
public class RakeSplit {
    static List<String> blocks(String rake) {
        int[] last = new int[26];
        for (int i = 0; i < rake.length(); i++) last[rake.charAt(i) - 'A'] = i;
        List<String> out = new ArrayList<>();
        int start = 0, end = 0;
        // Invariant: end is the last position of every destination seen in the current block, so
        // no cut before end is allowed and a cut right after end is.
        for (int i = 0; i < rake.length(); i++) {
            end = Math.max(end, last[rake.charAt(i) - 'A']);
            if (i == end) {
                out.add(rake.substring(start, i + 1));
                start = i + 1;
            }
        }
        return out;
    }

    public static void main(String[] args) {
        String rake = "KLKMPQPRSTRUVUV";
        List<String> b = blocks(rake);
        List<Integer> sizes = new ArrayList<>();
        for (String s : b) sizes.add(s.length());
        System.out.println("wagons " + rake + ": blocks " + String.join(" | ", b) + ", sizes " + sizes);
        String one = "ABCBA";
        System.out.println("wagons " + one + ": blocks " + String.join(" | ", blocks(one)));
    }
}
