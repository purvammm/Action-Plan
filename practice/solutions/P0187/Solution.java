import java.util.*;

class Solution {
    public List<String> findRepeatedDnaSequences(String s) {
        List<String> result = new ArrayList<>();
        Map<Integer, Integer> count = new HashMap<>();         // window code -> occurrences so far
        int code = 0;
        // Invariant: after s[i] is read, the low 20 bits of code encode the last ten letters,
        // two bits per letter, the oldest in the highest bits; the code is unique per window.
        for (int i = 0; i < s.length(); i++) {
            code = ((code << 2) | bits(s.charAt(i))) & 0xFFFFF;   // shift in s[i], drop s[i - 10]
            if (i < 9) continue;                                   // the first window ends at index 9
            if (count.merge(code, 1, Integer::sum) == 2) result.add(s.substring(i - 9, i + 1));   // second time only
            Trace.row("i", i, "window", s.substring(i - 9, i + 1), "code (20 bits)", String.format("%20s", Integer.toBinaryString(code)).replace(' ', '0'), "seen", count.get(code), "result", new ArrayList<>(result)); // @trace
        }
        return result;
    }

    private static int bits(char c) {                         // two bits per letter
        return switch (c) {
            case 'A' -> 0;
            case 'C' -> 1;
            case 'G' -> 2;
            default -> 3;                                     // 'T'
        };
    }
}
