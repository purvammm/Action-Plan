package in.rasoirush.rules;

import static in.rasoirush.rules.TestData.MILK;
import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

class StockFanOutTest {

    private static Duration ms(long millis) {
        return Duration.ofMillis(millis);
    }

    /** Runs the fan-out and returns the answer together with the time it took. */
    private record Timed(Optional<StockAnswer> answer, long millis) {}

    private static Timed ask(StockFanOut fanOut, int quantity) throws InterruptedException {
        long start = System.nanoTime();
        Optional<StockAnswer> answer = fanOut.best(MILK, quantity);
        return new Timed(answer, (System.nanoTime() - start) / 1_000_000);
    }

    @Test
    void picksTheMostUnitsAmongTheAnswersThatArriveInTime() throws InterruptedException {
        StockFanOut fanOut = new StockFanOut(List.of(
                SimulatedStore.answering("PNQ-BANER", 14, ms(120)),
                SimulatedStore.answering("PNQ-KOTHRUD", 3, ms(60)),
                SimulatedStore.answering("BLR-HSR", 40, ms(2_000))), ms(400));   // most units, far too slow

        Timed result = ask(fanOut, 2);

        assertThat(result.answer()).map(StockAnswer::store).contains("PNQ-BANER");
        assertThat(result.millis()).as("the slow store must not hold up the answer").isLessThan(1_000);
    }

    @Test
    void asksEveryStoreAtTheSameTimeOnVirtualThreads() throws InterruptedException {
        List<SimulatedStore> stores = List.of(
                SimulatedStore.answering("PNQ-BANER", 14, ms(250)),
                SimulatedStore.answering("PNQ-KOTHRUD", 3, ms(250)),
                SimulatedStore.answering("BLR-HSR", 8, ms(250)));

        Timed result = ask(new StockFanOut(List.copyOf(stores), ms(600)), 5);

        // one after another would take 750 ms; at the same time it takes about 250 ms
        assertThat(result.millis()).isLessThan(600);
        assertThat(result.answer()).map(StockAnswer::store).contains("PNQ-BANER");
        assertThat(stores).allMatch(SimulatedStore::lastCallOnVirtualThread);
    }

    @Test
    void anOfflineStoreGivesNoAnswer() throws InterruptedException {
        StockFanOut fanOut = new StockFanOut(List.of(
                SimulatedStore.offline("PNQ-BANER", ms(30)),
                SimulatedStore.answering("PNQ-KOTHRUD", 3, ms(60))), ms(400));

        assertThat(ask(fanOut, 2).answer()).map(StockAnswer::store).contains("PNQ-KOTHRUD");
    }

    @Test
    void noAnswerInTimeMeansNoAnswer() throws InterruptedException {
        StockFanOut fanOut = new StockFanOut(List.of(
                SimulatedStore.answering("PNQ-BANER", 14, ms(1_500)),
                SimulatedStore.answering("PNQ-KOTHRUD", 3, ms(1_500))), ms(100));

        Timed result = ask(fanOut, 2);

        assertThat(result.answer()).isEmpty();
        assertThat(result.millis()).isLessThan(800);
    }
}
