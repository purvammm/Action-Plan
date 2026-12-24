package railsaathi;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;

import railsaathi.booking.Booking;
import railsaathi.booking.BookingService;
import railsaathi.booking.Passenger;
import railsaathi.booking.Status;
import railsaathi.fares.FareCalculator;
import railsaathi.fares.TravelClass;
import railsaathi.network.Train;
import railsaathi.network.Train.Stop;

/**
 * Times a busy booking day (task 3):
 *
 *   java -cp out railsaathi.Timing            20000 bookings
 *   java -cp out railsaathi.Timing 10000      another size, for a doubling experiment
 *
 * The day is the same on every run (a fixed seed), so the checksum must not change when
 * you only make the code faster: it covers every status lookup, every chart and every
 * waitlist. A real bug fix may change it, because the answers change.
 */
public final class Timing {

    private static final String[] CODES = { "AMD", "NAD", "ANA", "VDR", "BRH", "ANK", "SUR", "NVS", "VLD", "VAP", "DAH", "PAL", "BOR", "MUM" };
    private static final int[] KM = { 0, 45, 64, 100, 170, 180, 230, 260, 300, 325, 370, 425, 460, 490 };

    public static void main(String[] args) {
        int n = args.length > 0 ? Integer.parseInt(args[0]) : 20_000;
        int trains = Math.max(1, n / 1_500);
        Random rnd = new Random(2027);
        BookingService service = new BookingService(new FareCalculator());
        for (int t = 0; t < trains; t++) {
            Train train = route(30_001 + t);
            service.addCoaches(train, TravelClass.SLEEPER, 6, 72);
            service.addCoaches(train, TravelClass.AC_THREE, 2, 64);
            service.addCoaches(train, TravelClass.AC_TWO, 1, 48);
        }
        TravelClass[] classes = { TravelClass.SLEEPER, TravelClass.SLEEPER, TravelClass.SLEEPER, TravelClass.AC_THREE, TravelClass.AC_TWO };

        long start = System.nanoTime();
        List<String> pnrs = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            int from = rnd.nextInt(CODES.length - 1);
            int to = from + 1 + rnd.nextInt(Math.min(6, CODES.length - 1 - from));
            Passenger p = new Passenger("Passenger " + i, 5 + rnd.nextInt(80));
            Booking b = service.book(30_001 + rnd.nextInt(trains), p, CODES[from], CODES[to], classes[rnd.nextInt(classes.length)]);
            pnrs.add(b.pnr());
        }
        long booked = System.nanoTime();

        long checksum = 17;
        for (int i = 0; i < n; i++) {
            Booking b = service.status(pnrs.get(rnd.nextInt(n)));
            checksum = 31 * checksum + b.status().ordinal() * 1_000 + b.seat();
        }
        long looked = System.nanoTime();

        int cancelled = 0;
        for (int i = 0; i < n / 20; i++) {
            String pnr = pnrs.get(rnd.nextInt(n));
            if (service.status(pnr).status() == Status.CANCELLED) continue;
            service.cancel(pnr);
            cancelled++;
        }
        long done = System.nanoTime();

        for (int t = 0; t < trains; t++) {
            for (TravelClass c : TravelClass.values()) {
                for (Booking b : service.chart(30_001 + t, c)) checksum = 31 * checksum + b.pnr().hashCode() + b.seat();
                for (String pnr : service.waitlist(30_001 + t, c)) checksum = 31 * checksum + pnr.hashCode();
            }
        }

        System.out.println("Rail Saathi busy day: " + n + " bookings on " + trains + " trains, "
                + n + " status lookups, " + cancelled + " cancellations");
        System.out.printf("book      %6d ms%n", (booked - start) / 1_000_000);
        System.out.printf("status    %6d ms%n", (looked - booked) / 1_000_000);
        System.out.printf("cancel    %6d ms%n", (done - looked) / 1_000_000);
        System.out.printf("total     %6d ms%n", (done - start) / 1_000_000);
        System.out.println("checksum  " + Long.toHexString(checksum) + " (a speed-up must not change this)");
    }

    /** A 14-stop route from Ahmedabad to Mumbai, with its own train number. */
    private static Train route(int number) {
        List<Stop> stops = new ArrayList<>();
        for (int i = 0; i < CODES.length; i++) stops.add(Fixtures.stop(CODES[i], "Station " + CODES[i], KM[i]));
        return new Train(number, "Saathi Express " + number, stops);
    }
}
