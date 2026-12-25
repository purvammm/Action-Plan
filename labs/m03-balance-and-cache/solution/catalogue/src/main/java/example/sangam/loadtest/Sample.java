package example.sangam.loadtest;

/**
 * One request of a scenario.
 *
 * @param sentNanos    when it was due to be sent, in nanoseconds from the start of the measured period
 * @param latencyNanos from that moment until the response (or the failure) arrived
 * @param status       the HTTP status, or 0 when no response arrived (connection refused, time-out)
 * @param instance     the X-Instance header (which app answered), or "-" without a response
 * @param version      the menu version in the response body, or -1
 */
public record Sample(long sentNanos, long latencyNanos, int status, String instance, long version) {

    public boolean ok() {
        return status == 200;
    }

    public double latencyMs() {
        return latencyNanos / 1e6;
    }
}
