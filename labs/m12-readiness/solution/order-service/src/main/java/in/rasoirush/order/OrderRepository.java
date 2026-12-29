package in.rasoirush.order;

import java.util.Map;
import java.util.Optional;

import in.rasoirush.order.CatalogueClient.CatalogueProduct;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
class OrderRepository {

    record OrderView(String orderRef, String customer, String storeCode, long totalPaise, String status, String collectRef) {
    }

    private final JdbcClient jdbc;

    OrderRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The order and its lines in one transaction; the order reference looks like RR-PNQ-2026-000123. */
    @Transactional
    OrderView insert(PlaceOrder order, Map<String, CatalogueProduct> prices, long totalPaise, String idempotencyKey) {
        OrderView stored = jdbc.sql("""
                insert into orders (order_ref, customer, store_code, total_paise, status, idempotency_key)
                values ('RR-' || :city || '-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('order_number_seq')::text, 6, '0'),
                        :customer, :store, :total, 'NEW', :key)
                returning order_ref, customer, store_code, total_paise, status, collect_ref""")
                .param("city", order.storeCode().substring(0, 3))
                .param("customer", order.customer())
                .param("store", order.storeCode())
                .param("total", totalPaise)
                .param("key", idempotencyKey)
                .query(OrderView.class)
                .single();
        int lineNo = 1;
        for (PlaceOrder.Line line : order.lines()) {
            jdbc.sql("""
                    insert into order_line (order_ref, line_no, sku, quantity, price_paise)
                    values (:orderRef, :lineNo, :sku, :quantity, :price)""")
                    .param("orderRef", stored.orderRef())
                    .param("lineNo", lineNo++)
                    .param("sku", line.sku())
                    .param("quantity", line.quantity())
                    .param("price", prices.get(line.sku()).pricePaise())
                    .update();
        }
        return stored;
    }

    Optional<OrderView> findByIdempotencyKey(String idempotencyKey) {
        return jdbc.sql("""
                select order_ref, customer, store_code, total_paise, status, collect_ref
                from orders where idempotency_key = :key""")
                .param("key", idempotencyKey)
                .query(OrderView.class)
                .optional();
    }

    void paymentRequested(String orderRef, String collectRef) {
        jdbc.sql("update orders set status = 'PAYMENT_REQUESTED', collect_ref = :collectRef where order_ref = :orderRef")
                .param("collectRef", collectRef)
                .param("orderRef", orderRef)
                .update();
    }

    Optional<OrderView> find(String orderRef) {
        return jdbc.sql("""
                select order_ref, customer, store_code, total_paise, status, collect_ref
                from orders where order_ref = :orderRef""")
                .param("orderRef", orderRef)
                .query(OrderView.class)
                .optional();
    }
}
