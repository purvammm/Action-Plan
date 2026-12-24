// Try-it check: the int multiplication wraps around before any comparison can see it.
public class Wrap {
    public static void main(String[] args) {
        int result = 214748364;          // Integer.MAX_VALUE / 10
        int digit = 8;
        int next = result * 10 + digit;  // 2 147 483 648 does not fit in an int
        System.out.println(next + " " + (next > Integer.MAX_VALUE));
    }
}
