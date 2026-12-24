import java.util.StringTokenizer;

public class TrIo2 {
    public static void main(String[] args) {
        String line = "  12951   12952 ";
        System.out.println(line.split(" ").length);
        System.out.println(line.trim().split("\\s+").length);
        System.out.println(new StringTokenizer(line).countTokens());
    }
}
