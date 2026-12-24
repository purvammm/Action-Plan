// Lesson 3.2 · the answer to the "Try it" prediction: three amounts of 10^9 added in an int.
// Run: java --source 21 Overflow.java
public class Overflow {
    public static void main(String[] args) {
        int total = 0;
        for (int i = 0; i < 3; i++) total += 1_000_000_000;
        System.out.println(total);
        long safe = 0;
        for (int i = 0; i < 3; i++) safe += 1_000_000_000;
        System.out.println(safe);
    }
}
