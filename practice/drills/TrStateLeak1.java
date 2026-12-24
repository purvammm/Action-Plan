import java.util.Arrays;

public class TrStateLeak1 {
    static void book(int[] seats, int i) {
        seats[i] = 1;
        seats = new int[seats.length];
        seats[0] = 1;
    }

    public static void main(String[] args) {
        int[] coach = {0, 0, 0, 0};
        int[] view = coach;
        book(coach, 2);
        view[3] = 1;
        int[] copy = coach.clone();
        copy[1] = 1;
        System.out.println(Arrays.toString(coach));
        System.out.println(Arrays.toString(copy));
    }
}
