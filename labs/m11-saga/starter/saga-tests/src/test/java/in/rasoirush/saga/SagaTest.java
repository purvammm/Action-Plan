package in.rasoirush.saga;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;

import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/** The saga's paths, one order each: capture, decline, a slow PaySetu, a late and a very late capture, no stock. */
@Order(1)
@ExtendWith(RasoiRushExtension.class)
class SagaTest {

    @Test
    void everyPathEndsInAFinalStateWithTheRightMoneyAndStock(RasoiRush rr) {
        rr.db(rr.inventory).sql("update stock set on_hand = 20, reserved = 0 where store = 'HYD-GACHI' and sku = 'RR-SKU-0725'").update();
        String paid = Orders.next("PNQ"), declined = Orders.next("BLR"), slow = Orders.next("PNQ"), late = Orders.next("HYD");
        String veryLate = Orders.next("BLR"), kits = Orders.next("HYD"), noKits = Orders.next("HYD");
        rr.place(paid, "Ananya", "ananya@upi", "PNQ-BANER", "RR-SKU-0042", 2, null);
        rr.place(declined, "Rohan", "blocked.payer@upi", "BLR-HSR", "RR-SKU-0107", 1, null);
        rr.place(slow, "Ananya", "slow.payer@upi", "PNQ-KOTHRUD", "RR-SKU-0230", 1, null);
        rr.place(late, "Meera", "late.payer@upi", "HYD-GACHI", "RR-SKU-0311", 1, null);
        rr.place(veryLate, "Rohan", "very.late.payer@upi", "BLR-HSR", "RR-SKU-0042", 3, null);
        rr.place(kits, "Meera", "meera@upi", "HYD-GACHI", "RR-SKU-0725", 15, null);
        Wait.until(Duration.ofSeconds(20), () -> rr.saga(kits) != null && !rr.saga(kits).equals("STARTED"));
        rr.place(noKits, "Meera", "meera@upi", "HYD-GACHI", "RR-SKU-0725", 10, null);   // only 5 kits left

        List<String> all = List.of(paid, declined, slow, late, veryLate, kits, noKits);
        Wait.until(Duration.ofSeconds(40), () -> all.stream().allMatch(id -> List.of("COMPLETED", "CANCELLED", "REFUNDED").contains(rr.saga(id)))
                && "REFUNDED".equals(rr.saga(veryLate)));                // cancelled at the 3 s deadline, refunded after the 6 s capture

        SoftAssertions soft = new SoftAssertions();
        int right = check(soft, rr, paid, "COMPLETED", "CONFIRMED", 1, 0)
                + check(soft, rr, declined, "CANCELLED", "RELEASED", 0, 0)
                + check(soft, rr, slow, "COMPLETED", "CONFIRMED", 1, 0)
                + check(soft, rr, late, "COMPLETED", "CONFIRMED", 1, 0)
                + check(soft, rr, veryLate, "REFUNDED", "RELEASED", 1, 1)
                + check(soft, rr, kits, "COMPLETED", "CONFIRMED", 1, 0)
                + check(soft, rr, noKits, "CANCELLED", "REJECTED", 0, 0);
        int kitsLeft = rr.db(rr.inventory).sql("select on_hand - reserved from stock where store = 'HYD-GACHI' and sku = 'RR-SKU-0725'")
                .query(Integer.class).single();
        soft.assertThat(kitsLeft).as("meal kits left at Gachibowli after 15 were sold").isEqualTo(5);
        LabReport.put("saga_paths", right);
        LabReport.put("slow_paysetu_debits", rr.paySetu.debitsFor(slow));
        LabReport.put("declined_released", reservation(rr, declined));
        LabReport.put("very_late_refunds", rr.paySetu.refundsFor(veryLate));
        soft.assertAll();
    }

    /** Soft-asserts one order's saga, reservation and money; returns 1 when all four are right. */
    private static int check(SoftAssertions soft, RasoiRush rr, String orderId, String saga, String reservation, int debits, int refunds) {
        String got = rr.saga(orderId);
        System.out.printf(">> %s: saga %s, reservation %s, PaySetu debits %d, refunds %d%n", orderId, got, reservation(rr, orderId),
                rr.paySetu.debitsFor(orderId), rr.paySetu.refundsFor(orderId));
        soft.assertThat(got).as(orderId + " saga").isEqualTo(saga);
        soft.assertThat(reservation(rr, orderId)).as(orderId + " reservation").isEqualTo(reservation);
        soft.assertThat(rr.paySetu.debitsFor(orderId)).as(orderId + " PaySetu debits").isEqualTo(debits);
        soft.assertThat(rr.paySetu.refundsFor(orderId)).as(orderId + " PaySetu refunds").isEqualTo(refunds);
        boolean ok = saga.equals(got) && reservation.equals(reservation(rr, orderId)) && rr.paySetu.debitsFor(orderId) == debits
                && rr.paySetu.refundsFor(orderId) == refunds;
        return ok ? 1 : 0;
    }

    static String reservation(RasoiRush rr, String orderId) {
        return rr.db(rr.inventory).sql("select status from reservation where order_id = ?").param(orderId).query(String.class)
                .optional().orElse("none");
    }
}
