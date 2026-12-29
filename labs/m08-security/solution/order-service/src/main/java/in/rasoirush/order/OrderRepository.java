package in.rasoirush.order;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/** Orders in PostgreSQL. customer_id holds the owner's Keycloak "sub" claim. */
@Repository
public class OrderRepository {

    private static final String COLUMNS =
            "order_number, store_code, status, total, deliver_to, delivery_note, placed_at";

    private final JdbcClient jdbc;

    public OrderRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** The customer's own orders, newest first. */
    public List<OrderView> findByCustomer(String customerId) {
        return jdbc.sql("select " + COLUMNS + " from orders where customer_id = :customer order by placed_at desc")
                .param("customer", customerId)
                .query(OrderRepository::view)
                .list();
    }

    /**
     * STEP 4: one order, but only if it belongs to this customer. Somebody else's order looks
     * exactly like a missing one, so the answer does not even confirm that the number exists.
     */
    public Optional<OrderView> findByOrderNumberAndCustomer(String orderNumber, String customerId) {
        return jdbc.sql("select " + COLUMNS + " from orders where order_number = :number and customer_id = :customer")
                .param("number", orderNumber)
                .param("customer", customerId)
                .query(OrderRepository::view)
                .optional();
    }

    /** STEP 4: the owner check is part of the UPDATE itself; false means "no such order of yours". */
    public boolean updateDeliveryNote(String orderNumber, String customerId, String note) {
        return jdbc.sql("update orders set delivery_note = :note where order_number = :number and customer_id = :customer")
                .param("note", note)
                .param("number", orderNumber)
                .param("customer", customerId)
                .update() == 1;
    }

    private static OrderView view(ResultSet rs, int row) throws SQLException {
        return new OrderView(rs.getString("order_number"), rs.getString("store_code"), rs.getString("status"),
                rs.getBigDecimal("total"), rs.getString("deliver_to"), rs.getString("delivery_note"),
                rs.getTimestamp("placed_at").toInstant());
    }
}
