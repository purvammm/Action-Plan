package railsaathi.planner;

import java.util.List;

import railsaathi.planner.model.Network;
import railsaathi.planner.model.Station;
import railsaathi.planner.model.Stop;
import railsaathi.planner.model.Track;
import railsaathi.planner.model.Train;
import railsaathi.planner.model.TrainType;

/** A small hand-made network whose answers can be worked out on paper. */
public final class TestNetworks {

    private TestNetworks() { }

    /**
     * Seven stations: AMRJ Amarpur Junction (km 0), BLG Belagaon (40), DPN Deepnagar and CHD
     * Chandanpur (95 on the main line, 99 by the loop through DPN), SNPJ Sonapur Junction (180),
     * and TRK Tarakot and UDG Udaygarh on a line of their own.
     * <pre>
     * train  from       stops (arrive/depart, km)
     * 11001  AMRJ 06:00 BLG 06:40/06:42 (40), CHD 07:30/07:35 (95), SNPJ 09:00 (180)
     * 11002  SNPJ 16:00 CHD 17:25/17:30 (85), BLG 18:18/18:20 (140), AMRJ 19:00 (180)
     * 51001  AMRJ 06:00 BLG 06:55/06:56 (40), DPN 07:40/07:41 (72), CHD 08:10 (99)
     * 51005  AMRJ 11:55 BLG 12:35/12:35 (40, a stop with no wait), CHD 13:20 (95)
     * 51007  AMRJ 06:00 BLG 06:40 (40)
     * 21001  AMRJ 23:30 SNPJ 01:15 the next day (180)
     * 61001  TRK 10:15 UDG 11:00 (30)
     * </pre>
     */
    public static Network small() {
        List<Station> stations = List.of(
                new Station("AMRJ", "Amarpur Junction", 0, 0, 8, true),
                new Station("BLG", "Belagaon", 40, 0, 2, false),
                new Station("DPN", "Deepnagar", 70, 10, 1, false),
                new Station("CHD", "Chandanpur", 95, 0, 2, false),
                new Station("SNPJ", "Sonapur Junction", 180, 0, 6, true),
                new Station("TRK", "Tarakot", 500, 500, 1, false),
                new Station("UDG", "Udaygarh", 530, 500, 1, false));
        List<Track> tracks = List.of(
                new Track("AMRJ", "BLG", 40, "L001"), new Track("BLG", "CHD", 55, "L001"), new Track("CHD", "SNPJ", 85, "L001"),
                new Track("BLG", "DPN", 32, "L002"), new Track("DPN", "CHD", 27, "L002"), new Track("TRK", "UDG", 30, "L003"));
        List<Train> trains = List.of(
                new Train(11001, "Amarpur Sonapur Express", TrainType.EXPRESS, 3_000, 60, List.of(
                        new Stop("AMRJ", 345, 360, 0), new Stop("BLG", 400, 402, 40), new Stop("CHD", 450, 455, 95), new Stop("SNPJ", 540, 550, 180))),
                new Train(11002, "Sonapur Amarpur Express", TrainType.EXPRESS, 3_000, 60, List.of(
                        new Stop("SNPJ", 945, 960, 0), new Stop("CHD", 1045, 1050, 85), new Stop("BLG", 1098, 1100, 140), new Stop("AMRJ", 1140, 1150, 180))),
                new Train(51001, "Amarpur Chandanpur Passenger", TrainType.PASSENGER, 1_000, 30, List.of(
                        new Stop("AMRJ", 345, 360, 0), new Stop("BLG", 415, 416, 40), new Stop("DPN", 460, 461, 72), new Stop("CHD", 490, 500, 99))),
                new Train(51005, "Amarpur Chandanpur Passenger", TrainType.PASSENGER, 1_000, 30, List.of(
                        new Stop("AMRJ", 700, 715, 0), new Stop("BLG", 755, 755, 40), new Stop("CHD", 800, 810, 95))),
                new Train(51007, "Amarpur Belagaon Passenger", TrainType.PASSENGER, 1_000, 30, List.of(
                        new Stop("AMRJ", 345, 360, 0), new Stop("BLG", 400, 410, 40))),
                new Train(21001, "Amarpur Sonapur Superfast", TrainType.SUPERFAST, 4_500, 85, List.of(
                        new Stop("AMRJ", 1395, 1410, 0), new Stop("SNPJ", 1515, 1525, 180))),
                new Train(61001, "Tarakot Udaygarh Passenger", TrainType.PASSENGER, 1_000, 30, List.of(
                        new Stop("TRK", 600, 615, 0), new Stop("UDG", 660, 670, 30))));
        return new Network(stations, tracks, trains, List.of(), List.of());
    }
}
