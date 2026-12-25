package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;
import org.springframework.boot.test.json.JacksonTester;
import org.springframework.boot.test.json.JsonContent;
import org.springframework.context.ApplicationContext;

@JsonTest   // only the JSON mapper the application configures, plus the testers
class OrderJsonTest {

    @Autowired JacksonTester<OrderView> json;

    @Test
    void slice(@Autowired ApplicationContext context) {
        SliceReport.print("@JsonTest", context);
    }

    @Test
    void writesMoneyAsANumberAndTimeAsIso8601() throws Exception {
        OrderView view = new OrderView("RR-PNQ-2027-000123", "Ananya", "PNQ-BANER",
                new BigDecimal("85.00"), "PLACED", Instant.parse("2027-10-25T13:40:00Z"));

        JsonContent<OrderView> written = json.write(view);

        System.out.println(">> " + written.getJson());
        assertThat(written).extractingJsonPathStringValue("$.placedAt").isEqualTo("2027-10-25T13:40:00Z");
        assertThat(written).hasJsonPathNumberValue("$.total");
    }

    @Test
    void readsTheSameShapeBack() throws Exception {
        OrderView read = json.parseObject("""
                {"orderNumber": "RR-BLR-2027-000124", "customer": "Rohan", "storeCode": "BLR-HSR",
                 "total": 199.00, "status": "PLACED", "placedAt": "2027-10-25T14:05:00Z"}""");

        assertThat(read.total()).isEqualByComparingTo("199.00");
    }
}
