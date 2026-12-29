package in.rasoirush.order;

import java.util.List;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

// Lines between "// snippet:<id>" and "// end" are shown in the simulator, exactly as they ran.
interface OrderRepository extends JpaRepository<Order, Long> {

    // snippet:lazy
    // The innocent-looking query behind the slow page
    List<Order> findByCustomerIdOrderByPlacedAtDesc(Long customerId);
    // end

    // snippet:join-fetch
    @Query("""
           select o from Order o
             join fetch o.lines l
             join fetch l.product
           where o.customer.id = :customerId
           order by o.placedAt desc""")
    List<Order> findHistoryWithJoinFetch(Long customerId);
    // end

    // snippet:entity-graph
    @EntityGraph(attributePaths = {"lines", "lines.product"})
    List<Order> findWithLinesByCustomerIdOrderByPlacedAtDesc(Long customerId);
    // end

    // snippet:projection
    @Query("""
           select new in.rasoirush.order.OrderLineRow(o.orderNumber, p.name, l.quantity)
           from OrderLine l join l.order o join l.product p
           where o.customer.id = :customerId
           order by o.placedAt desc, l.id""")
    List<OrderLineRow> findHistoryRows(Long customerId);
    // end
}
