import java.util.Arrays;

// Try-it check: how many parts does split(" ") return for a field with untidy spaces?
public class SplitCount {
    public static void main(String[] args) {
        String[] parts = " a  b ".split(" ");
        System.out.println(parts.length + " " + Arrays.toString(parts));
    }
}
