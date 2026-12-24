package in.rasoirush.order;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface OrderRepository extends JpaRepository<Order, Long> {

    // The innocent-looking query behind the slow page
    List<Order> findByCustomerIdOrderByPlacedAtDesc(Long customerId);

    // Fix 1: JOIN FETCH in JPQL
    @Query("""
           select o from Order o
             join fetch o.lines l
             join fetch l.product
           where o.customer.id = :customerId
           order by o.placedAt desc""")
    List<Order> findHistoryWithJoinFetch(Long customerId);

    // Fix 2: an entity graph on a derived query
    @EntityGraph(attributePaths = {"lines", "lines.product"})
    List<Order> findWithLinesByCustomerIdOrderByPlacedAtDesc(Long customerId);

    // Fix 4: a DTO projection (fix 3, batch fetching, is a setting)
    @Query("""
           select new in.rasoirush.order.OrderLineRow(o.orderNumber, p.name, l.quantity)
           from OrderLine l join l.order o join l.product p
           where o.customer.id = :customerId
           order by o.placedAt desc, l.id""")
    List<OrderLineRow> findHistoryRows(Long customerId);
}
