package in.rasoirush.order;

import java.math.BigDecimal;
import java.util.List;
import java.util.concurrent.CompletableFuture;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class OrderService {

    private final JdbcClient jdbc;
    private int priceLookups;

    public OrderService(JdbcClient jdbc) { this.jdbc = jdbc; }

    @Transactional
    public void place(String orderId, int units) {
        System.out.printf("   place(%s, %d units): transaction active=%s%n", orderId, units,
                TransactionSynchronizationManager.isActualTransactionActive());
        jdbc.sql("insert into orders (order_id, units) values (?, ?)").params(orderId, units).update();
        if (units > 2) throw new IllegalStateException("only 2 units of RR-SKU-0042 left at PNQ-BANER");
    }

    public void importAll(List<String> orderIds, List<Integer> units) {    // calls place() on this
        for (int i = 0; i < orderIds.size(); i++) {
            try {
                place(orderIds.get(i), units.get(i));
            } catch (IllegalStateException e) {
                System.out.println("   failed: " + e.getMessage());
            }
        }
    }

    @Cacheable("prices")
    public BigDecimal price(String sku) {
        priceLookups++;                                   // stands in for a database query
        return new BigDecimal("30.00");
    }

    public BigDecimal basketTotal(String sku, int units) { // calls price() on this
        return price(sku).multiply(BigDecimal.valueOf(units));
    }

    @Async
    public CompletableFuture<String> sendSms(String customer) {
        return CompletableFuture.completedFuture(Thread.currentThread().getName());
    }

    public String confirm(String customer) {              // calls sendSms() on this
        return sendSms(customer).join();
    }

    int priceLookups() { return priceLookups; }
}
