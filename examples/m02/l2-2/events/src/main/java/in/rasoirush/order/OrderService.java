package in.rasoirush.order;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OrderService {

    private final JdbcClient jdbc;
    private final ApplicationEventPublisher events;

    public OrderService(JdbcClient jdbc, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.events = events;
    }

    @Transactional
    public void place(String orderId, String customer, String store, int units) {
        jdbc.sql("insert into orders (order_id, customer, store, units) values (?, ?, ?, ?)")
                .params(orderId, customer, store, units).update();
        events.publishEvent(new OrderPlaced(orderId, customer, store, units));   // listeners run now
        int inStock = jdbc.sql("select units from stock where store = ? and sku = 'RR-SKU-0042'")
                .param(store).query(Integer.class).single();
        if (units > inStock) {
            throw new IllegalStateException("RR-SKU-0042 at " + store + ": " + units + " requested, " + inStock + " in stock");
        }
        jdbc.sql("update stock set units = units - ? where store = ? and sku = 'RR-SKU-0042'").params(units, store).update();
    }

    // An admin import with no @Transactional: each statement commits on its own.
    public void importOrder(String orderId, String customer, String store, int units) {
        jdbc.sql("insert into orders (order_id, customer, store, units) values (?, ?, ?, ?)")
                .params(orderId, customer, store, units).update();
        events.publishEvent(new OrderPlaced(orderId, customer, store, units));
    }
}
