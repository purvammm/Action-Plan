import java.util.Random;

public class SameSeed {
    static int pickCoach(int coaches) {
        return new Random(42).nextInt(coaches);   // a new generator with the same seed on every call
    }

    public static void main(String[] args) {
        System.out.println("new Random(42) per call: " + pickCoach(16) + " " + pickCoach(16) + " " + pickCoach(16));
        Random shared = new Random(42);            // one generator, created once
        System.out.println("one shared generator:    " + shared.nextInt(16) + " " + shared.nextInt(16) + " " + shared.nextInt(16));
    }
}
