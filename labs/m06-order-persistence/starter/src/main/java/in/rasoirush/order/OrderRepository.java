package in.rasoirush.order;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrderRepository extends JpaRepository<Order, Long> {

    /**
     * The newest orders for the operations list. This query loads only the orders; OrderSummary.from()
     * then touches three lazy associations, and each one costs extra SELECTs: 62 for 50 orders.
     * Fix all three so that OrderListQueryCountTest lists 50 orders in 3 statements or fewer.
     */
    // STEP 2: case 1, the customer of each order (a lazy @ManyToOne used in the list). Load it in
    // this query with a fetch join. Case 2 is step 3 (Order.lines), case 3 is step 4 (Product).
    @Query("select o from Order o order by o.placedAt desc, o.id desc")
    List<Order> findLatest(Limit limit);

    /** One order with everything the detail page shows, in one query. */
    @EntityGraph(attributePaths = { "customer", "deliveryAddress", "lines", "lines.product" })
    Optional<Order> findDetailByOrderNumber(String orderNumber);

    Optional<Order> findByOrderNumber(String orderNumber);
}
