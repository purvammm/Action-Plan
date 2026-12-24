package railsaathi.booking;

import java.util.ArrayList;
import java.util.List;

/** The waiting bookings of one class on one train, first come first. Holds PNRs only. */
final class Waitlist {

    private final List<String> pnrs = new ArrayList<>();

    void add(String pnr) {
        pnrs.add(pnr);
    }

    boolean remove(String pnr) {
        return pnrs.remove(pnr);
    }

    /** A copy of the waiting PNRs in order, safe to loop over while the list changes. */
    List<String> inOrder() {
        return List.copyOf(pnrs);
    }

    int size() {
        return pnrs.size();
    }
}
