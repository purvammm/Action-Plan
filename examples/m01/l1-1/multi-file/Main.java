// No build tool, no javac: `java Main.java` compiles Main.java in memory and
// finds Pricing in Pricing.java next to it (multi-file source launch, JDK 22+).
public class Main {
    public static void main(String[] args) {
        System.out.println("RR-SKU-0042 x 3 = " + Pricing.lineTotal("30.00", 3));
    }
}
