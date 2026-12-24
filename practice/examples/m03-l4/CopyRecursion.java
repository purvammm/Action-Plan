// Lesson 3.4 · A hidden copy in a recursion. Slicing the array in every call (as Python's
// seats[1:] would) copies n - 1, n - 2, ... elements: O(n^2) time, and every slice stays alive
// until its call returns. Passing an index instead copies nothing.
// Run: java --source 21 CopyRecursion.java
import java.util.Arrays;

public class CopyRecursion {
    static long copied;

    static long totalSliced(int[] seats) {
        if (seats.length == 0) return 0;
        int[] rest = Arrays.copyOfRange(seats, 1, seats.length);
        copied += rest.length;
        return seats[0] + totalSliced(rest);
    }

    static long total(int[] seats, int i) {
        if (i == seats.length) return 0;
        return seats[i] + total(seats, i + 1);
    }

    public static void main(String[] args) {
        int n = 2000;
        int[] seats = new int[n];
        Arrays.fill(seats, 3);
        copied = 0;
        long a = totalSliced(seats);
        System.out.println("sliced: total " + a + ", " + copied + " elements copied, n(n-1)/2 = " + (long) n * (n - 1) / 2);
        System.out.println("index:  total " + total(seats, 0) + ", 0 elements copied");
    }
}
