// The "fix the bug" task of lesson 11.1: addFirst on a ring buffer computes the new head with
// (head - 1) % a.length, which is -1 when head is 0, because Java's % keeps the sign of the left side.
public class ModTrap {
    public static void main(String[] args) {
        System.out.println("-1 % 4 = " + (-1 % 4) + ", Math.floorMod(-1, 4) = " + Math.floorMod(-1, 4)
                + ", (0 - 1 + 4) % 4 = " + ((0 - 1 + 4) % 4));
        int[] a = new int[4];
        int head = 0;
        try {
            head = (head - 1) % a.length;                 // the bug
            a[head] = 300;
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("buggy addFirst: " + e.getMessage());
        }
        head = 0;
        head = (head - 1 + a.length) % a.length;          // the fix
        a[head] = 300;
        System.out.println("fixed addFirst wrote slot " + head);
    }
}
