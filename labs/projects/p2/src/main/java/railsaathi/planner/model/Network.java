package railsaathi.planner.model;

import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * The whole Rail Saathi network: stations, track segments, trains with their stops, and the
 * waitlists and cancellations of sold-out trains. It is immutable, and the constructor checks
 * that every reference is valid, so a query never meets an unknown station or train.
 */
public final class Network {

    private final List<Station> stations;
    private final List<Track> tracks;
    private final List<Train> trains;
    private final List<WaitlistEntry> waitlist;
    private final List<Cancellation> cancellations;
    private final Map<String, Station> stationByCode = new LinkedHashMap<>();
    private final Map<Integer, Train> trainByNumber = new LinkedHashMap<>();

    public Network(List<Station> stations, List<Track> tracks, List<Train> trains,
                   List<WaitlistEntry> waitlist, List<Cancellation> cancellations) {
        this.stations = List.copyOf(stations);
        this.tracks = List.copyOf(tracks);
        this.trains = List.copyOf(trains);
        this.waitlist = List.copyOf(waitlist);
        this.cancellations = List.copyOf(cancellations);
        Set<String> names = new HashSet<>();
        for (Station s : this.stations) {
            if (stationByCode.putIfAbsent(s.code(), s) != null) throw new IllegalArgumentException("two stations have the code " + s.code());
            if (!names.add(s.name())) throw new IllegalArgumentException("two stations are called " + s.name());
        }
        for (Track t : this.tracks) {
            requireStation(t.from(), "track " + t.from() + "-" + t.to());
            requireStation(t.to(), "track " + t.from() + "-" + t.to());
        }
        for (Train t : this.trains) {
            if (trainByNumber.putIfAbsent(t.number(), t) != null) throw new IllegalArgumentException("two trains have the number " + t.number());
            for (Stop s : t.stops()) requireStation(s.station(), "train " + t.number());
        }
        Set<String> pnrs = new HashSet<>();
        for (WaitlistEntry w : this.waitlist) {
            requireTrain(w.train(), "PNR " + w.pnr());
            if (!pnrs.add(w.pnr())) throw new IllegalArgumentException("two waitlist entries have the PNR " + w.pnr());
        }
        for (Cancellation c : this.cancellations) requireTrain(c.train(), "a cancellation");
    }

    private void requireStation(String code, String where) {
        if (!stationByCode.containsKey(code)) throw new IllegalArgumentException(where + " refers to an unknown station " + code);
    }

    private void requireTrain(int number, String where) {
        if (!trainByNumber.containsKey(number)) throw new IllegalArgumentException(where + " refers to an unknown train " + number);
    }

    public List<Station> stations() { return stations; }
    public List<Track> tracks() { return tracks; }
    public List<Train> trains() { return trains; }
    public List<WaitlistEntry> waitlist() { return waitlist; }
    public List<Cancellation> cancellations() { return cancellations; }

    /** The station with this code, if there is one. O(1) expected. */
    public Optional<Station> station(String code) {
        return Optional.ofNullable(stationByCode.get(code));
    }

    /** The train with this number, if there is one. O(1) expected. */
    public Optional<Train> train(int number) {
        return Optional.ofNullable(trainByNumber.get(number));
    }

    /** The stations by code, in file order. */
    public Map<String, Station> stationsByCode() {
        return Collections.unmodifiableMap(stationByCode);
    }

    /** The total number of stops of all trains. */
    public int stopCount() {
        int n = 0;
        for (Train t : trains) n += t.stops().size();
        return n;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Network n && stations.equals(n.stations) && tracks.equals(n.tracks) && trains.equals(n.trains)
                && waitlist.equals(n.waitlist) && cancellations.equals(n.cancellations);
    }

    @Override
    public int hashCode() {
        return Objects.hash(stations, tracks, trains, waitlist, cancellations);
    }

    @Override
    public String toString() {
        return "Network[" + stations.size() + " stations, " + tracks.size() + " tracks, " + trains.size() + " trains, "
                + stopCount() + " stops, " + waitlist.size() + " waitlisted, " + cancellations.size() + " cancellations]";
    }
}
