package in.rasoirush.order;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrderRepository extends JpaRepository<Order, Long> {

    /**
     * The newest orders for the operations list, in 3 statements whatever the number of orders up
     * to 64: this query, one batch of lines and one batch of products.
     *
     * STEP 2: "join fetch o.customer" loads each order's customer in the same row (case 1). A to-one
     * join adds no rows, so the limit still counts orders.
     * STEP 3 and STEP 4: the lines (case 2) and each line's product (case 3) stay lazy; @BatchSize on
     * Order.lines and on Product loads them for all 50 orders with one query each.
     */
    @Query("select o from Order o join fetch o.customer order by o.placedAt desc, o.id desc")
    List<Order> findLatest(Limit limit);

    /** One order with everything the detail page shows, in one query. */
    @EntityGraph(attributePaths = { "customer", "deliveryAddress", "lines", "lines.product" })
    Optional<Order> findDetailByOrderNumber(String orderNumber);

    Optional<Order> findByOrderNumber(String orderNumber);
}
