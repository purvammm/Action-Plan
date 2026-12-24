import java.util.Arrays;

// Lesson 2.3 · try-it 1.
public class PredictFill {
    public static void main(String[] args) {
        int[][] seats = new int[2][];
        Arrays.fill(seats, new int[3]);
        seats[0][1] = 7;
        System.out.println(seats[1][1]);
    }
}
