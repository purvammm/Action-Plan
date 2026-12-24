package in.rasoirush.order;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrderRepository extends JpaRepository<Order, Long> {

    Optional<Order> findByOrderNumber(String orderNumber);

    @Query("select o from Order o join fetch o.lines where o.orderNumber = :orderNumber")
    Optional<Order> findWithLines(String orderNumber);
}
