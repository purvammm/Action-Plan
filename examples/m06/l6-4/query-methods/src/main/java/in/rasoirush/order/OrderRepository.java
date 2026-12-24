package in.rasoirush.order;

import in.rasoirush.order.Order.Status;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.ScrollPosition;
import org.springframework.data.domain.Slice;
import org.springframework.data.domain.Window;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.NativeQuery;
import org.springframework.data.jpa.repository.Query;

interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

    // Derived queries: Spring Data parses the method name into a query
    List<Order> findByStoreCodeAndStatusOrderByPlacedAtDesc(String storeCode, Status status);

    boolean existsByOrderNumber(String orderNumber);

    // JPQL with a record (DTO) projection: no entities are loaded
    @Query("""
           select new in.rasoirush.order.StoreSales(o.storeCode, count(o), sum(o.total))
           from Order o where o.status <> :excluded
           group by o.storeCode order by o.storeCode""")
    List<StoreSales> salesByStore(Status excluded);

    // Native SQL for a PostgreSQL feature JPQL lacks, read through an interface projection
    @NativeQuery("""
           select store_code as storeCode,
                  percentile_cont(0.5) within group (order by total) as medianTotal
           from orders group by store_code order by store_code""")
    List<StoreMedian> medianByStore();

    interface StoreMedian { String getStoreCode(); Double getMedianTotal(); }

    // Page: one page of rows plus a count query for the total
    Page<Order> findByStoreCode(String storeCode, Pageable pageable);

    // Slice: asks for one row more than the page size, no count
    Slice<Order> findSliceByStoreCode(String storeCode, Pageable pageable);

    // Window: keyset scrolling from the last row seen
    Window<Order> findFirst2ByStoreCodeOrderByPlacedAtDesc(String storeCode, ScrollPosition position);
}

record StoreSales(String storeCode, long orders, BigDecimal revenue) {}
