import java.util.Arrays;

// Lesson 2.3 · default values, filling, copying, and 2-D arrays as arrays of rows.
public class ArrayBasics {
    public static void main(String[] args) {
        // Every new array starts filled with its type's default value.
        System.out.println("int[]     " + Arrays.toString(new int[3]));
        System.out.println("long[]    " + Arrays.toString(new long[2]));
        System.out.println("double[]  " + Arrays.toString(new double[2]));
        System.out.println("boolean[] " + Arrays.toString(new boolean[2]));
        char[] blank = new char[1];
        System.out.println("char[]    code " + (int) blank[0] + " (the character \\u0000)");
        System.out.println("String[]  " + Arrays.toString(new String[2]));
        Integer[] waitlist = new Integer[2];
        System.out.println("Integer[] " + Arrays.toString(waitlist));
        try {
            int first = waitlist[0];                 // unboxing null
            System.out.println(first);
        } catch (NullPointerException e) {
            System.out.println("int first = waitlist[0] threw NullPointerException");
        }

        // Arrays.fill writes one value into every slot.
        int[] dist = new int[4];
        Arrays.fill(dist, Integer.MAX_VALUE);
        System.out.println("filled    " + Arrays.toString(dist));

        // For an array of arrays, that one value is one reference: every row is the same row.
        int[][] shared = new int[3][];
        Arrays.fill(shared, new int[2]);
        shared[0][0] = 5;
        System.out.println("fill rows " + Arrays.deepToString(shared) + ", shared[0] == shared[2]: " + (shared[0] == shared[2]));
        int[][] separate = new int[3][2];
        separate[0][0] = 5;
        System.out.println("new [3][2] " + Arrays.deepToString(separate));

        // Copies: copyOf pads with defaults or cuts, copyOfRange takes [from, to).
        int[] fares = {120, 85, 240};
        System.out.println("copyOf 5  " + Arrays.toString(Arrays.copyOf(fares, 5)));
        System.out.println("copyOf 2  " + Arrays.toString(Arrays.copyOf(fares, 2)));
        System.out.println("range 1-3 " + Arrays.toString(Arrays.copyOfRange(fares, 1, 3)));

        // clone() of a 2-D array copies the outer array only: the rows are shared.
        int[][] coach = {{1, 2}, {3, 4}};
        int[][] shallow = coach.clone();
        shallow[0][0] = 99;                          // writes into a shared row
        shallow[1] = new int[]{7, 7};                // replaces a row in the copy only
        System.out.println("after shallow edits: coach " + Arrays.deepToString(coach) + ", copy " + Arrays.deepToString(shallow));
        int[][] deep = new int[coach.length][];
        for (int r = 0; r < coach.length; r++) deep[r] = coach[r].clone();
        deep[0][0] = 1;
        System.out.println("after deep edit:     coach " + Arrays.deepToString(coach) + ", copy " + Arrays.deepToString(deep));

        // Rows can have different lengths: berths per coach.
        int[][] berths = new int[3][];
        for (int r = 0; r < 3; r++) berths[r] = new int[r + 1];
        System.out.println("jagged    " + Arrays.deepToString(berths) + ", rows " + berths.length + ", last row " + berths[2].length);

        // Printing an array directly shows its type and identity, not its values.
        System.out.println("println(fares) starts with " + String.valueOf(fares).substring(0, 3) + ", equals by value: "
                + Arrays.equals(fares, new int[]{120, 85, 240}) + ", == : " + (fares == fares.clone()));
    }
}
