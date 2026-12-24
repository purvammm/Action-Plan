package in.rasoirush.order;

import java.util.List;
import java.util.stream.Collectors;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface OrderRepository extends JpaRepository<Order, Long> {

    // The planted N+1: lines and products load lazily, one query per order and product
    List<Order> findByCustomerIdOrderByPlacedAtDesc(Long customerId);

    // The fix: one query with the lines and their products joined in
    @EntityGraph(attributePaths = {"lines", "lines.product"})
    List<Order> findWithLinesByCustomerIdOrderByPlacedAtDesc(Long customerId);

    /** What the history page shows for each order. */
    static List<String> render(List<Order> history) {
        return history.stream()
                .map(o -> o.getOrderNumber() + " " + o.getLines().stream()
                        .map(l -> l.getProduct().getName() + " x " + l.getQuantity())
                        .collect(Collectors.joining(", ")))
                .toList();
    }
}
