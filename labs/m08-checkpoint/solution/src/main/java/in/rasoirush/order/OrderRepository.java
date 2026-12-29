package in.rasoirush.order;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order, Long> {

    /** Fixed: the customer's orders with their lines in one query (a left join on order_line). */
    @EntityGraph(attributePaths = "lines")
    List<Order> findByCustomerIdOrderByPlacedAtDesc(String customerId);

    /** Fixed: one order, only if it belongs to this customer; anyone else's looks missing. */
    @EntityGraph(attributePaths = "lines")
    Optional<Order> findByIdAndCustomerId(Long id, String customerId);
}
