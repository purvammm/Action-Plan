package in.rasoirush.order;

import java.time.Clock;
import java.time.Year;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import in.rasoirush.order.domain.Ports.OrderNumbers;

/** Order numbers such as RR-PNQ-2027-000123: the store's city code, the year, and a PostgreSQL sequence. */
@Component
class SequenceOrderNumbers implements OrderNumbers {

    private final JdbcClient jdbc;
    private final Clock clock;

    SequenceOrderNumbers(JdbcClient jdbc, Clock clock) {
        this.jdbc = jdbc;
        this.clock = clock;
    }

    @Override
    public String next(String storeCode) {
        long n = jdbc.sql("select nextval('order_number_seq')").query(Long.class).single();
        String city = storeCode.substring(0, storeCode.indexOf('-'));
        return "RR-%s-%d-%06d".formatted(city, Year.now(clock).getValue(), n);
    }
}
