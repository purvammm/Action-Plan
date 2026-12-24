package in.rasoirush.order;

import jakarta.persistence.QueryHint;
import java.util.Collection;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.QueryHints;

interface OrderRepository extends JpaRepository<Order, Long> {

    // A collection fetch combined with a page request
    @EntityGraph(attributePaths = "lines")
    Page<Order> findByCustomerId(Long customerId, Pageable pageable);

    // The same query with the pre-7.4 behaviour switched back on
    @EntityGraph(attributePaths = "lines")
    @QueryHints(@QueryHint(name = "org.hibernate.limitInMemory", value = "true"))
    @Query("select o from Order o where o.customer.id = :customerId")
    Page<Order> findPageLimitInMemory(Long customerId, Pageable pageable);

    // The portable fix, query 1 of 2: page over the ids only
    @Query(value = "select o.id from Order o where o.customer.id = :customerId",
           countQuery = "select count(o) from Order o where o.customer.id = :customerId")
    Page<Long> findIdPage(Long customerId, Pageable pageable);

    // The portable fix, query 2 of 2: fetch just those orders with their lines
    @EntityGraph(attributePaths = "lines")
    List<Order> findByIdIn(Collection<Long> ids, Sort sort);
}
