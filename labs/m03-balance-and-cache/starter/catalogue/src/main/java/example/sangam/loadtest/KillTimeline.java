package example.sangam.loadtest;

import java.util.List;

/**
 * Splits the requests of the kill scenario by when they were sent: before the kill, between the kill and the
 * moment HAProxy marked the instance DOWN (the health-check interval), and after that.
 *
 * @param killNanos when the instance was killed, from the start of the measured period
 * @param downNanos when HAProxy was first seen reporting it DOWN, or -1 if it never did
 */
public record KillTimeline(long killNanos, long downNanos) {

    public record Counts(int beforeKill, int errorsBeforeKill, int inWindow, int errorsInWindow, int afterDown,
                         int errorsAfterDown) {
    }

    public boolean detected() {
        return downNanos >= 0;
    }

    /** Without a DOWN, everything after the kill counts as "after": nothing ever stopped the failures. */
    public Counts classify(List<Sample> samples) {
        int before = 0, errorsBefore = 0, window = 0, errorsWindow = 0, after = 0, errorsAfter = 0;
        long end = detected() ? downNanos : killNanos;
        for (Sample s : samples) {
            boolean failed = !s.ok();
            if (s.sentNanos() < killNanos) {
                before++;
                if (failed) errorsBefore++;
            } else if (s.sentNanos() < end) {
                window++;
                if (failed) errorsWindow++;
            } else {
                after++;
                if (failed) errorsAfter++;
            }
        }
        return new Counts(before, errorsBefore, window, errorsWindow, after, errorsAfter);
    }
}
