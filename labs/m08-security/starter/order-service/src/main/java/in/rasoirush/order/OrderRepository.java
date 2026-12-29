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
     * STEP 4: any signed-in customer gets any order by its number (BOLA). Replace this method with
     * findByOrderNumberAndCustomer(orderNumber, customerId), which adds "and customer_id = :customer",
     * so that somebody else's order looks exactly like a missing one.
     */
    public Optional<OrderView> findByOrderNumber(String orderNumber) {
        return jdbc.sql("select " + COLUMNS + " from orders where order_number = :number")
                .param("number", orderNumber)
                .query(OrderRepository::view)
                .optional();
    }

    /** STEP 4: the same hole in a write. Add the customer to the method and to the WHERE clause. */
    public boolean updateDeliveryNote(String orderNumber, String note) {
        return jdbc.sql("update orders set delivery_note = :note where order_number = :number")
                .param("note", note)
                .param("number", orderNumber)
                .update() == 1;
    }

    private static OrderView view(ResultSet rs, int row) throws SQLException {
        return new OrderView(rs.getString("order_number"), rs.getString("store_code"), rs.getString("status"),
                rs.getBigDecimal("total"), rs.getString("deliver_to"), rs.getString("delivery_note"),
                rs.getTimestamp("placed_at").toInstant());
    }
}
