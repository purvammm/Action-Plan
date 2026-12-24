package railsaathi;

import java.util.List;

import railsaathi.booking.BookingService;
import railsaathi.booking.Passenger;
import railsaathi.fares.FareCalculator;
import railsaathi.fares.TravelClass;
import railsaathi.network.Station;
import railsaathi.network.Train;
import railsaathi.network.Train.Stop;

/** Test data shared by the tests: one train along the Gujarat coast and small services around it. */
final class Fixtures {

    private Fixtures() { }

    static final int COASTAL = 29001;

    /**
     * The Saathi Coastal Express, 7 stops and 6 segments:
     * stop 0 AMD Ahmedabad (km 0), 1 NAD Nadiad (45), 2 VDR Vadodara (100), 3 BRH Bharuch (170),
     * 4 SUR Surat (230), 5 VLD Valsad (300), 6 MUM Mumbai (490).
     */
    static Train coastal() {
        return new Train(COASTAL, "Saathi Coastal Express", List.of(
                stop("AMD", "Ahmedabad", 0), stop("NAD", "Nadiad", 45), stop("VDR", "Vadodara", 100),
                stop("BRH", "Bharuch", 170), stop("SUR", "Surat", 230), stop("VLD", "Valsad", 300),
                stop("MUM", "Mumbai", 490)));
    }

    /** A service running the Coastal Express with sleeper coaches only. */
    static BookingService sleeperService(int coaches, int berthsPerCoach) {
        BookingService service = new BookingService(new FareCalculator());
        service.addCoaches(coastal(), TravelClass.SLEEPER, coaches, berthsPerCoach);
        return service;
    }

    static Passenger p(String name, int age) {
        return new Passenger(name, age);
    }

    static Stop stop(String code, String name, int km) {
        return new Stop(new Station(code, name), km);
    }
}
