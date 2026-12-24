package railsaathi;

import static railsaathi.TestRunner.test;

import java.util.List;

import railsaathi.TestRunner.TestCase;
import railsaathi.fares.FareCalculator;
import railsaathi.fares.TravelClass;

final class FareCalculatorTest {

    private FareCalculatorTest() { }

    static List<TestCase> tests() {
        FareCalculator f = new FareCalculator();
        return List.of(
            test("Fare: distance times the rate, plus the reservation fee", () -> {
                Check.equal(100 * 45 + 2_000, f.fare(TravelClass.SLEEPER, 100, 30), "100 km sleeper");
                Check.equal(230 * 120 + 4_000, f.fare(TravelClass.AC_THREE, 230, 30), "230 km 3A");
            }),
            test("Fare: short journeys are charged as 50 km", () -> {
                Check.equal(50 * 175 + 5_000, f.fare(TravelClass.AC_TWO, 12, 30), "12 km 2A");
            }),
            test("Fare: concessions apply to the distance part only", () -> {
                Check.equal(4_500 - 1_800 + 2_000, f.fare(TravelClass.SLEEPER, 100, 60), "aged 60: 40% off 4500");
                Check.equal(4_500 - 2_250 + 2_000, f.fare(TravelClass.SLEEPER, 100, 11), "aged 11: 50% off 4500");
                Check.equal(4_500 + 2_000, f.fare(TravelClass.SLEEPER, 100, 12), "aged 12: no concession");
            }),
            test("Fare: a concession is rounded down to a whole paisa", () -> {
                // 45 km is charged as 50 km: 50 * 45 = 2250 paise, and 40% of that is 900.
                Check.equal(2_250 - 900 + 2_000, f.fare(TravelClass.SLEEPER, 45, 70), "aged 70, 45 km");
                // 107 km sleeper is 4815 paise; 50% is 2407.5, rounded down to 2407.
                Check.equal(4_815 - 2_407 + 2_000, f.fare(TravelClass.SLEEPER, 107, 9), "aged 9, 107 km");
            }),
            test("Fare: children under 5 cannot be booked on their own", () -> {
                Check.throwsA(IllegalArgumentException.class, () -> f.fare(TravelClass.SLEEPER, 100, 4), "aged 4");
            })
        );
    }
}
