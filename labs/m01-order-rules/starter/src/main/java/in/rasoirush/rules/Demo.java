package in.rasoirush.rules;

import in.rasoirush.rules.OrderEvent.HandedOver;
import in.rasoirush.rules.OrderEvent.PackingFinished;
import in.rasoirush.rules.OrderEvent.PaymentCaptured;
import in.rasoirush.rules.OrderEvent.RiderPickedUp;

import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * Runs the library end to end with the course data:
 * java -cp target/classes in.rasoirush.rules.Demo
 */
public final class Demo {

    private static final DateTimeFormatter PUNE_TIME =
            DateTimeFormatter.ofPattern("HH:mm").withZone(ZoneId.of("Asia/Kolkata"));

    public static void main(String[] args) throws InterruptedException {
        ManualClock clock = new ManualClock(Instant.parse("2027-03-14T13:25:00Z"));   // 18:55 in Pune
        Pricing pricing = new Pricing(PricingRules.fromClasspath(PricingRules.DEFAULT_RESOURCE));
        OrderLifecycle lifecycle = new OrderLifecycle(clock);
        Sku milk = Sku.of("RR-SKU-0042");

        Order ananya = Order.place("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER", List.of(
                new OrderLine(milk, "Toned milk 500 ml", 2, Money.of("30.00")),
                new OrderLine(Sku.of("RR-SKU-0107"), "Paneer 200 g", 1, Money.of("95.00"))), clock);
        System.out.printf("== Ananya's order %s from %s, placed %s IST%n",
                ananya.id(), ananya.store(), PUNE_TIME.format(ananya.placedAt()));
        for (OrderLine line : ananya.lines()) {
            System.out.printf("   %d x %-22s %s%n", line.quantity(), line.name(), line.total());
        }
        Bill bill = pricing.bill(ananya);
        System.out.printf("   subtotal %s | GST %s | delivery %s | total %s%n",
                bill.subtotal(), bill.gst(), bill.delivery(), bill.total());

        System.out.println("== Its states, on a clock moved by hand");
        Order order = ananya;
        record Step(Duration after, OrderEvent event) {}
        for (Step step : List.of(
                new Step(Duration.ofMinutes(3), new PaymentCaptured("PAYSETU-UPI-7Q2M")),
                new Step(Duration.ofMinutes(6), new PackingFinished("PNQ-BANER")),
                new Step(Duration.ofMinutes(2), new RiderPickedUp("Imran")),
                new Step(Duration.ofMinutes(7), new HandedOver()))) {
            clock.advance(step.after());
            order = lifecycle.apply(order, step.event());
            System.out.printf("   %s  %s%n", PUNE_TIME.format(clock.instant()), order.state());
        }

        Order rohan = Order.place("RR-BLR-2027-000456", "Rohan", "BLR-HSR", List.of(
                new OrderLine(Sku.of("RR-SKU-0518"), "Whole wheat atta 5 kg", 1, Money.of("245.00")),
                new OrderLine(milk, "Toned milk 500 ml", 2, Money.of("30.00"))), clock);
        Coupon rasoi50 = new Coupon.FlatOff("RASOI50", Money.of("50.00"), Money.of("299.00"));
        Bill rohansBill = pricing.bill(rohan, rasoi50);
        System.out.printf("== Rohan's order %s with coupon %s%n", rohan.id(), rasoi50.code());
        System.out.printf("   subtotal %s | discount %s | GST %s | delivery %s | total %s%n",
                rohansBill.subtotal(), rohansBill.discount(), rohansBill.gst(), rohansBill.delivery(), rohansBill.total());

        Order meera = Order.place("RR-HYD-2027-000789", "Meera", "HYD-GACHI", List.of(
                new OrderLine(milk, "Toned milk 500 ml", 1, Money.of("30.00"))), clock);
        clock.advance(Duration.ofMinutes(14));
        System.out.println("== A UPI callback 14 minutes late");
        System.out.printf("   %s -> %s%n", meera.id(), lifecycle.apply(meera, new PaymentCaptured("PAYSETU-UPI-9K4D")).state());

        Duration timeout = Duration.ofMillis(400);
        StockFanOut fanOut = new StockFanOut(List.of(
                SimulatedStore.answering("PNQ-BANER", 14, Duration.ofMillis(120)),
                SimulatedStore.answering("PNQ-KOTHRUD", 3, Duration.ofMillis(60)),
                SimulatedStore.answering("BLR-HSR", 40, Duration.ofMillis(900))), timeout);
        System.out.printf("== Stock check: 2 x %s from 3 dark stores, timeout %d ms%n", milk, timeout.toMillis());
        long start = System.nanoTime();
        var best = fanOut.best(milk, 2);
        long tookMs = (System.nanoTime() - start) / 1_000_000;
        System.out.printf("   best answer: %s after %d ms (BLR-HSR needs 900 ms)%n",
                best.map(answer -> answer.store() + " with " + answer.units() + " units").orElse("none"), tookMs);
    }
}
