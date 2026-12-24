// Try-it check: a run of 12 must be written as the two chars '1' and '2'.
public class CompressBug {
    public static void main(String[] args) {
        System.out.println("buggy: " + compress("WWWWWWWWWWWW", true) + ", fixed: " + compress("WWWWWWWWWWWW", false));
    }

    static String compress(String s, boolean buggy) {
        char[] chars = s.toCharArray();
        int write = 0, read = 0;
        while (read < chars.length) {
            char c = chars[read];
            int start = read;
            while (read < chars.length && chars[read] == c) read++;
            chars[write++] = c;
            int run = read - start;
            if (run > 1) {
                if (buggy) chars[write++] = (char) ('0' + run);
                else for (char d : Integer.toString(run).toCharArray()) chars[write++] = d;
            }
        }
        return new String(chars, 0, write);
    }
}
