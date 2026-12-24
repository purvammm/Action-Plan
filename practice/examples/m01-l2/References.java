import java.util.Arrays;

// Stack frames, heap objects and references: what a = b really copies.
public class References {
    // The parameter s is a new variable in a new stack frame, holding a copy of the caller's
    // reference. Writing through it changes the one array both variables point to.
    static void cancelLast(int[] s) {
        s[s.length - 1] = 0;
    }

    // Reassigning the parameter changes only this frame's variable; the caller never sees it.
    static void replaceAll(int[] s) {
        s = new int[]{0, 0, 0};
        s[0] = 4;
    }

    // A primitive parameter holds a copy of the value itself.
    static void book(int free) {
        free = free - 1;
    }

    public static void main(String[] args) {
        int[] seats = {3, 1, 2};        // seats lives in main's frame; the array lives on the heap
        int[] alias = seats;            // copies the reference: still one array
        alias[0] = 9;
        System.out.println("after alias[0] = 9:   seats = " + Arrays.toString(seats));

        int[] copy = seats.clone();     // a second array with the same values
        copy[1] = 7;
        System.out.println("after copy[1] = 7:    seats = " + Arrays.toString(seats) + ", copy = " + Arrays.toString(copy));
        System.out.println("alias == seats: " + (alias == seats) + ", copy == seats: " + (copy == seats));
        int[] same = {9, 1, 2};
        System.out.println("same == seats: " + (same == seats) + ", Arrays.equals(same, seats): " + Arrays.equals(same, seats));

        cancelLast(seats);
        System.out.println("after cancelLast:     seats = " + Arrays.toString(seats));
        replaceAll(seats);
        System.out.println("after replaceAll:     seats = " + Arrays.toString(seats));

        int free = 5;
        book(free);
        System.out.println("after book(free):     free = " + free);
    }
}
