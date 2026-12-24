// Must NOT compile: char + int is an int, and assigning it back to a char needs a cast. (java-char-arithmetic)
public class CharPlusOne {
    public static void main(String[] args) {
        char c = 'a';
        c = c + 1;
        System.out.println(c);
    }
}
