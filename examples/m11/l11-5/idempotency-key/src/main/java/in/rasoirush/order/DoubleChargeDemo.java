package in.rasoirush.order;

import in.rasoirush.paysetu.PaySetuStub;
import java.math.RoundingMode;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
class DoubleChargeDemo implements ApplicationRunner {

    private final PaymentsClient payments;
    private final JdbcClient jdbc;

    DoubleChargeDemo(PaymentsClient payments, JdbcClient jdbc) {
        this.payments = payments;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        System.out.println("== 1. v1, no key: PaySetu is slow, order-service times out and retries");
        payments.payV1("{\"orderId\":\"RR-PNQ-2027-000123\",\"vpa\":\"ananya@upi\",\"amount\":60.00}");
        Thread.sleep(1500);
        report("RR-PNQ-2027-000123");

        System.out.println("== 2. v2, the same retries with Idempotency-Key: 6f1c2a9e-7d42-4b8e-9a51-000124");
        PaySetuStub.slowFirstCall = true;
        String body = "{\"orderId\":\"RR-BLR-2027-000124\",\"vpa\":\"rohan@upi\",\"amount\":90.00}";
        payments.payV2("6f1c2a9e-7d42-4b8e-9a51-000124", body);
        report("RR-BLR-2027-000124");

        System.out.println("== 3. The same key with a different amount");
        payments.payV2("6f1c2a9e-7d42-4b8e-9a51-000124",
                "{\"orderId\":\"RR-BLR-2027-000124\",\"vpa\":\"rohan@upi\",\"amount\":9.00}");
    }

    private void report(String orderId) {
        long rows = jdbc.sql("select count(*) from payment where order_id = ?").param(orderId).query(Long.class).single();
        System.out.println("  PaySetu debited " + orderId + ": \u20b9" + PaySetuStub.debited.get(orderId).setScale(2, RoundingMode.HALF_EVEN)
                + "; payment rows: " + rows);
    }
}
