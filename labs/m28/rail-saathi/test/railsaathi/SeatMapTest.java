package railsaathi;

import static railsaathi.TestRunner.test;

import java.util.List;

import railsaathi.TestRunner.TestCase;
import railsaathi.seats.SeatMap;

final class SeatMapTest {

    private SeatMapTest() { }

    static List<TestCase> tests() {
        return List.of(
            test("SeatMap: labels count coaches and berths from 1", () -> {
                SeatMap m = new SeatMap("S", 2, 8, 6);
                Check.equal("S1-01", m.label(0), "seat 0");
                Check.equal("S1-08", m.label(7), "seat 7");
                Check.equal("S2-01", m.label(8), "seat 8");
                Check.equal(16, m.seats(), "seats in two coaches of 8");
            }),
            test("SeatMap: a journey leaves its seat free from the stop where it ends", () -> {
                SeatMap m = new SeatMap("S", 1, 2, 6);
                m.reserve(0, 0, 2);
                Check.isTrue(!m.isFree(0, 1, 3), "seat 0 is sold on segment 1");
                Check.isTrue(m.isFree(0, 2, 4), "seat 0 is free from stop 2, where the first journey ends");
            }),
            test("SeatMap: firstFree gives the lowest seat free for the whole journey", () -> {
                SeatMap m = new SeatMap("S", 1, 3, 6);
                m.reserve(0, 3, 5);
                Check.equal(1, m.firstFree(2, 4), "seat 0 is sold on segment 3");
                Check.equal(0, m.firstFree(0, 3), "seat 0 is free on segments 0 to 2");
                m.reserve(1, 0, 6);
                m.reserve(2, 0, 6);
                Check.equal(-1, m.firstFree(4, 6), "no seat is free on segment 4");
            }),
            test("SeatMap: a seat cannot be sold twice on one segment", () -> {
                SeatMap m = new SeatMap("S", 1, 2, 6);
                m.reserve(0, 1, 4);
                Check.throwsA(IllegalStateException.class, () -> m.reserve(0, 3, 5), "reserving segment 3 again");
            }),
            test("SeatMap: release frees the journey's segments", () -> {
                SeatMap m = new SeatMap("S", 1, 1, 6);
                m.reserve(0, 1, 4);
                m.release(0, 1, 4);
                Check.isTrue(m.isFree(0, 1, 4), "seat 0 is free again from stop 1 to stop 4");
            }),
            test("SeatMap: a journey must go forward and stay on the route", () -> {
                SeatMap m = new SeatMap("S", 1, 2, 6);
                Check.throwsA(IllegalArgumentException.class, () -> m.isFree(0, 3, 3), "from == to");
                Check.throwsA(IllegalArgumentException.class, () -> m.isFree(0, 4, 2), "from after to");
                Check.throwsA(IllegalArgumentException.class, () -> m.isFree(0, 0, 7), "beyond the last stop");
                Check.throwsA(IllegalArgumentException.class, () -> m.isFree(2, 0, 1), "no seat 2");
            })
        );
    }
}
