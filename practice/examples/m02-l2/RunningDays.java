// Lesson 2.2 · a Rail Saathi train's running days as a 7-bit mask: bit 0 is Monday, bit 6 is Sunday.
public class RunningDays {
    static final String[] DAY = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};

    static String bits(int x) {                       // 7 binary digits, Sunday on the left
        String s = Integer.toBinaryString(x);
        return "0".repeat(Math.max(0, 7 - s.length())) + s;
    }

    public static void main(String[] args) {
        int days = (1 << 0) | (1 << 2) | (1 << 4);    // Mon, Wed, Fri
        System.out.println("runs on       " + bits(days) + " = " + days);
        System.out.println("runs on Wed?  " + ((days >> 2) & 1));
        System.out.println("runs on Thu?  " + ((days & (1 << 3)) != 0));

        days |= 1 << 6;                               // set: add Sunday
        System.out.println("add Sun       " + bits(days));
        days &= ~(1 << 0);                            // clear: drop Monday
        System.out.println("drop Mon      " + bits(days));
        days ^= 1 << 5;                               // toggle Saturday on
        days ^= 1 << 5;                               // and off again
        System.out.println("toggle Sat x2 " + bits(days));

        System.out.println("days running  " + Integer.bitCount(days));
        System.out.println("lowest bit    " + bits(days & -days) + " (first day: " + DAY[Integer.numberOfTrailingZeros(days)] + ")");
        System.out.println("drop lowest   " + bits(days & (days - 1)));

        // Visit the running days from Monday up, removing one set bit per step.
        StringBuilder list = new StringBuilder();
        for (int rest = days; rest != 0; rest &= rest - 1) list.append(DAY[Integer.numberOfTrailingZeros(rest)]).append(' ');
        System.out.println("in order      " + list.toString().trim());

        // Two's complement and the two right shifts.
        System.out.println("-1 in binary  " + Integer.toBinaryString(-1));
        System.out.println("~5 = " + ~5 + ", ~5 + 1 = " + (~5 + 1));
        System.out.println("-16 >> 2 = " + (-16 >> 2) + ", -16 >>> 2 = " + (-16 >>> 2));
        System.out.println("1 << 31 = " + (1 << 31) + ", 1 << 32 = " + (1 << 32) + ", 1L << 32 = " + (1L << 32));
        System.out.println("1 << 3 - 1 = " + (1 << 3 - 1) + ", (1 << 3) - 1 = " + ((1 << 3) - 1));
    }
}
