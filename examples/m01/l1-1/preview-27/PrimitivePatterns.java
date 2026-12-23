// Primitive types in patterns are a preview language feature in JDK 25
// (JEP 507). Without --enable-preview the compiler refuses the switch.
public class PrimitivePatterns {
    static String band(int minutes) {
        return switch (minutes) {
            case int m when m <= 20 -> "on time";
            case int m when m <= 30 -> "late";
            case int m -> "very late (" + m + " min)";
        };
    }
    public static void main(String[] args) {
        System.out.println(band(18) + ", " + band(26) + ", " + band(44));
    }
}
