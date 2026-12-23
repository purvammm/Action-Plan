package in.seatsaathi.booking;

/**
 * Formats rupee amounts with Indian digit grouping: ₹1,249, ₹1,24,900, ₹1,23,45,678.
 *
 * <p>Written out by hand so the result does not depend on which locale data the Java runtime
 * ships (minimal and jlink runtimes may lack {@code jdk.localedata}).
 */
public final class Inr {

    private Inr() {
    }

    public static String format(long rupees) {
        String sign = rupees < 0 ? "-" : "";
        String digits = Long.toString(Math.abs(rupees));
        if (digits.length() <= 3) {
            return sign + "₹" + digits;
        }
        String lastThree = digits.substring(digits.length() - 3);
        String rest = digits.substring(0, digits.length() - 3);
        StringBuilder grouped = new StringBuilder();
        // Above the last three digits, India groups in pairs (lakh, crore).
        int firstGroup = rest.length() % 2 == 0 ? 2 : 1;
        grouped.append(rest, 0, firstGroup);
        for (int i = firstGroup; i < rest.length(); i += 2) {
            grouped.append(',').append(rest, i, i + 2);
        }
        return sign + "₹" + grouped + "," + lastThree;
    }
}
