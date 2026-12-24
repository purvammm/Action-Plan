package railsaathi.planner.query;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Random;

import org.junit.jupiter.api.Test;

import railsaathi.planner.TestNetworks;
import railsaathi.planner.data.Generator;
import railsaathi.planner.model.Network;
import railsaathi.planner.model.Stop;
import railsaathi.planner.model.Train;

class DirectTrainsTest {

    private final DirectTrains small = new DirectTrains(TestNetworks.small());

    private static List<Integer> numbers(List<DirectTrains.Option> options) {
        return options.stream().map(o -> o.train().number()).toList();
    }

    @Test
    void findsTheTrainsThatCallAtBothStationsInOrder() {
        assertEquals(List.of(11001, 51001, 51005), numbers(small.between("AMRJ", "CHD")));
    }

    @Test
    void leavesOutTrainsThatCallAtBothStationsTheOtherWay() {
        assertEquals(List.of(11002), numbers(small.between("CHD", "AMRJ")));
    }

    @Test
    void sortsByDepartureThenJourneyTimeThenTrainNumber() {
        // 11001 and 51007 both leave at 06:00 and take 40 minutes; 51001 leaves at 06:00 and takes 55.
        assertEquals(List.of(11001, 51007, 51001, 51005), numbers(small.between("AMRJ", "BLG")));
    }

    @Test
    void timesAJourneyPastMidnight() {
        DirectTrains.Option night = small.between("AMRJ", "SNPJ").getLast();
        assertEquals(21001, night.train().number());
        assertEquals(23 * 60 + 30, night.departsAt());
        assertEquals(105, night.minutes());
        assertEquals(24 * 60 + 75, night.arrivesAt());   // 01:15 on the next day
    }

    @Test
    void boardsAtAStopWithNoWait() {
        DirectTrains.Option o = small.between("BLG", "CHD").getLast();
        assertEquals(51005, o.train().number());
        assertEquals(12 * 60 + 35, o.departsAt());
        assertEquals(45, o.minutes());
    }

    @Test
    void addsUpDistanceAndFare() {
        List<DirectTrains.Option> options = small.between("AMRJ", "CHD");
        assertEquals(95, options.get(0).km());
        assertEquals(3_000 + 60 * 95, options.get(0).farePaise());   // Rs 87.00
        assertEquals(99, options.get(1).km());                       // the passenger train goes round by DPN
        assertEquals(1_000 + 30 * 99, options.get(1).farePaise());   // Rs 39.70
    }

    @Test
    void returnsAnEmptyListWhenNoTrainRunsDirectly() {
        assertTrue(small.between("TRK", "AMRJ").isEmpty());         // another part of the network
        assertTrue(small.between("DPN", "SNPJ").isEmpty());         // reachable, but only with a change
    }

    @Test
    void rejectsUnknownStationsAndAJourneyToItself() {
        IllegalArgumentException e = assertThrows(IllegalArgumentException.class, () -> small.between("XYZ", "AMRJ"));
        assertTrue(e.getMessage().contains("XYZ"), e.getMessage());
        assertThrows(IllegalArgumentException.class, () -> small.between("AMRJ", "XYZ"));
        assertThrows(IllegalArgumentException.class, () -> small.between("AMRJ", "AMRJ"));
    }

    /** A slow, obviously right answer: look at every train. */
    private static List<DirectTrains.Option> bruteForce(Network n, String from, String to) {
        List<DirectTrains.Option> out = new ArrayList<>();
        for (Train t : n.trains()) {
            int i = t.indexOf(from), j = t.indexOf(to);
            if (i >= 0 && j > i) out.add(new DirectTrains.Option(t, i, j));
        }
        out.sort(Comparator.comparingInt(DirectTrains.Option::departsAt).thenComparingInt(DirectTrains.Option::minutes)
                .thenComparingInt(o -> o.train().number()));
        return out;
    }

    @Test
    void agreesWithABruteForceOnAGeneratedNetwork() {
        Network n = Generator.generate(2027, 600, 400);
        DirectTrains direct = new DirectTrains(n);
        Random rnd = new Random(7);
        int nonEmpty = 0;
        for (int q = 0; q < 400; q++) {
            String from, to;
            if (q % 2 == 0) {                                        // two stops of one train
                List<Stop> stops = n.trains().get(rnd.nextInt(n.trains().size())).stops();
                int i = rnd.nextInt(stops.size()), j = rnd.nextInt(stops.size());
                if (i == j) continue;
                from = stops.get(i).station();
                to = stops.get(j).station();
            } else {                                                 // any two stations
                from = n.stations().get(rnd.nextInt(n.stations().size())).code();
                to = n.stations().get(rnd.nextInt(n.stations().size())).code();
                if (from.equals(to)) continue;
            }
            List<DirectTrains.Option> expected = bruteForce(n, from, to);
            assertEquals(expected, direct.between(from, to), "query " + q + ": " + from + " to " + to);
            if (!expected.isEmpty()) nonEmpty++;
        }
        assertTrue(nonEmpty > 100, "too few queries had an answer: " + nonEmpty);
    }
}
