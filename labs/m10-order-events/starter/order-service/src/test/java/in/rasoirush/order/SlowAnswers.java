package in.rasoirush.order;

/**
 * After a request timed out, WireMock still sends its delayed answer. Waiting for it keeps that late
 * answer away from the next test's request on the same stand-in.
 */
final class SlowAnswers {

    private SlowAnswers() {
    }

    static void letFinish(long startNanos, long delayMillis) {
        long left = delayMillis + 200 - (System.nanoTime() - startNanos) / 1_000_000;
        if (left > 0) {
            try {
                Thread.sleep(left);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
    }
}
