// Lesson 2.1 · integer division rounds towards zero, % keeps the sign of the dividend,
// and Math.floorDiv, Math.floorMod and Math.ceilDiv give the other roundings.
public class DivisionAndModulo {
    public static void main(String[] args) {
        System.out.println(" 7 / 2 = " + (7 / 2) + "    -7 / 2 = " + (-7 / 2) + "    7 / -2 = " + (7 / -2));
        System.out.println(" 7 % 3 = " + (7 % 3) + "    -7 % 3 = " + (-7 % 3) + "    7 % -3 = " + (7 % -3) + "    -7 % 2 = " + (-7 % 2));
        System.out.println("floorDiv(-7, 2) = " + Math.floorDiv(-7, 2) + "    floorMod(-7, 2) = " + Math.floorMod(-7, 2) + "    floorMod(-7, 3) = " + Math.floorMod(-7, 3));
        System.out.println("ceilDiv(7, 2) = " + Math.ceilDiv(7, 2) + "    ceilDiv(-7, 2) = " + Math.ceilDiv(-7, 2));

        // An average of ints is an int unless you ask for a double before dividing.
        int boarded = 105, stations = 4;
        System.out.println("average: " + boarded / stations + " as int, " + (double) boarded / stations
                + " as double, " + (double) (boarded / stations) + " when the cast comes too late");

        // Rounding up: how many 72-berth coaches carry 1 000 passengers?
        int passengers = 1_000, berths = 72;
        System.out.println("coaches: " + passengers / berths + " rounded down, " + (passengers + berths - 1) / berths
                + " rounded up, " + Math.ceilDiv(passengers, berths) + " with Math.ceilDiv");

        // A circular line with stations 0..7: the station before station 0 is station 7.
        int n = 8, at = 0;
        System.out.println("before station 0: (at - 1) % n = " + (at - 1) % n + ", Math.floorMod(at - 1, n) = " + Math.floorMod(at - 1, n));

        // Testing for odd numbers.
        int delay = -3;
        System.out.println("-3 % 2 == 1 is " + (delay % 2 == 1) + ", -3 % 2 != 0 is " + (delay % 2 != 0));
    }
}
