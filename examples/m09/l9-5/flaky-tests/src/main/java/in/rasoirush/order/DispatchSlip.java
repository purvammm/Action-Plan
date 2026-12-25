package in.rasoirush.order;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

public final class DispatchSlip {

    private static final DateTimeFormatter HH_MM = DateTimeFormatter.ofPattern("HH:mm");

    // Flaky design: the printed time depends on the zone of whichever machine runs the code.
    public static String promisedByOnThisMachine(Instant placedAt) {
        return HH_MM.format(placedAt.plus(Duration.ofMinutes(20)).atZone(ZoneId.systemDefault()));
    }

    public static String promisedBy(Instant placedAt, ZoneId storeZone) {
        return HH_MM.format(placedAt.plus(Duration.ofMinutes(20)).atZone(storeZone));
    }
}
