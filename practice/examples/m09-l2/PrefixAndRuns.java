// Two more string summaries from Rail Saathi: the longest common prefix of the station names that
// match a search, and a coach's seat map compressed in place into runs.
public class PrefixAndRuns {
    public static void main(String[] args) {
        String[][] searches = {
            {"Bengaluru City", "Bengaluru Cantt", "Bengaluru East"},
            {"Secunderabad", "Sealdah", "Sehore"},
            {"Pune", "Agra"},
            {"Thane"}
        };
        for (String[] names : searches) {
            System.out.println("common prefix: \"" + longestCommonPrefix(names) + "\"");
        }

        // B = booked, F = free, W = waitlisted berth hold; one letter per berth along the coach.
        char[] seats = "BBBBFFWWWWWWWWWWWWB".toCharArray();
        int len = compress(seats);
        System.out.println("19 berths -> " + len + " chars: " + new String(seats, 0, len));
    }

    // Vertical scan: compare column i of every name; stop at the first mismatch or the shortest end.
    static String longestCommonPrefix(String[] names) {
        String first = names[0];
        for (int i = 0; i < first.length(); i++) {
            char c = first.charAt(i);
            for (int k = 1; k < names.length; k++) {
                if (i == names[k].length() || names[k].charAt(i) != c) return first.substring(0, i);
            }
        }
        return first;
    }

    // In place with a read index and a write index. Invariant: chars[0..write) is the compressed
    // form of chars[0..read), and write <= read, so writing never overwrites an unread char.
    static int compress(char[] chars) {
        int write = 0, read = 0;
        while (read < chars.length) {
            char c = chars[read];
            int start = read;
            while (read < chars.length && chars[read] == c) read++;
            chars[write++] = c;
            int run = read - start;
            if (run > 1) {
                for (char d : Integer.toString(run).toCharArray()) chars[write++] = d;   // 12 -> '1', '2'
            }
        }
        return write;
    }
}
