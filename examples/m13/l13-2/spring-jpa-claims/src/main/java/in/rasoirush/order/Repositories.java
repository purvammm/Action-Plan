package in.rasoirush.order;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

interface OrderRepository extends JpaRepository<CustomerOrder, Long> {

    long countByOrderNo(String orderNo);

    @Query("select distinct o from CustomerOrder o left join fetch o.lines")
    List<CustomerOrder> findAllWithLines();
}

interface AuditRepository extends JpaRepository<AuditEntry, Long> {

    long countByMessage(String message);
}
