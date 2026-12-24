package railsaathi.planner;

import java.util.Locale;

/** How the command line prints times, durations, fares and counts. */
final class Format {

    private Format() { }

    /** Minutes after midnight as HH:MM, with +1 for the next day: 1515 is "01:15+1". */
    static String time(int minutes) {
        int day = Math.floorDiv(minutes, 1440), m = Math.floorMod(minutes, 1440);
        String hhmm = String.format(Locale.ROOT, "%02d:%02d", m / 60, m % 60);
        return day == 0 ? hhmm : hhmm + "+" + day;
    }

    /** A duration such as "45m" or "1h 05m". */
    static String duration(int minutes) {
        return minutes < 60 ? minutes + "m" : String.format(Locale.ROOT, "%dh %02dm", minutes / 60, minutes % 60);
    }

    /** Paise as rupees, "Rs 87.00": Rs rather than the rupee sign, which not every console can print. */
    static String rupees(long paise) {
        return String.format(Locale.ROOT, "Rs %d.%02d", paise / 100, paise % 100);
    }

    /** A count with thousands separators, "3,000". */
    static String count(long n) {
        return String.format(Locale.ROOT, "%,d", n);
    }
}
