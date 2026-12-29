package in.rasoirush.order;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

public interface OrderRepository extends JpaRepository<Order, Long> {

    /** The customer's orders, newest first. */
    List<Order> findByCustomerIdOrderByPlacedAtDesc(String customerId);
}
