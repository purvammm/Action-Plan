package railsaathi.planner.model;

/**
 * One stop of a train. Times are minutes after midnight of the day the train leaves its
 * origin, so 1,510 is 01:10 on the next day. The train holds a platform from {@code arrive} up
 * to, but not including, {@code depart}: at its origin it is at the platform 15 minutes before
 * it departs, and at its terminus for 10 minutes after it arrives. {@code km} is the distance
 * from the origin along the train's route.
 */
public record Stop(String station, int arrive, int depart, int km) {

    public Stop {
        if (arrive < 0 || depart < arrive) {
            throw new IllegalArgumentException("stop at " + station + ": need 0 <= arrive <= depart, got " + arrive + " and " + depart);
        }
        if (km < 0) throw new IllegalArgumentException("stop at " + station + ": negative km");
    }
}
