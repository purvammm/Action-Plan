import java.util.Random;

public class ReservoirBound {
    public static void main(String[] args) {
        Random rnd = new Random(382);
        int[] passengers = {101, 102, 103};
        int sample = -1;
        try {
            for (int i = 0; i < passengers.length; i++) {
                if (rnd.nextInt(i) == 0) sample = passengers[i];   // should be nextInt(i + 1)
            }
        } catch (IllegalArgumentException e) {
            System.out.println("IllegalArgumentException: " + e.getMessage());
        }
        System.out.println("sample = " + sample);
    }
}
