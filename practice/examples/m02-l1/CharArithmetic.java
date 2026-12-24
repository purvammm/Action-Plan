import java.util.Arrays;

// Lesson 2.1 · a char is a 16-bit unsigned number, so arithmetic on chars gives ints.
public class CharArithmetic {
    public static void main(String[] args) {
        char c = 'c';
        System.out.println("'c' - 'a' = " + (c - 'a'));                       // an int index, 2
        System.out.println("(char) ('a' + 2) = " + (char) ('a' + 2));          // back to a char
        System.out.println("'a' + 'b' = " + ('a' + 'b'));                      // 97 + 98, an int
        System.out.println("\"\" + 'a' + 'b' = " + ("" + 'a' + 'b'));           // a String first, so concatenation
        System.out.println("(int) 'A' = " + (int) 'A' + ", 'a' - 'A' = " + ('a' - 'A'));
        System.out.println("'7' - '0' = " + ('7' - '0'));                      // a digit's value

        char next = 'a';
        next += 2;                         // compound assignment casts back to char
        next++;
        System.out.println("after += 2 and ++: " + next);

        // Counting letters of a station code with an int[26] indexed by c - 'a'.
        String code = "ahmedabad";
        int[] count = new int[26];
        for (char ch : code.toCharArray()) count[ch - 'a']++;
        System.out.println("a: " + count['a' - 'a'] + ", d: " + count['d' - 'a'] + ", z: " + count['z' - 'a']);
        System.out.println(Arrays.toString(Arrays.copyOf(count, 8)));
    }
}
