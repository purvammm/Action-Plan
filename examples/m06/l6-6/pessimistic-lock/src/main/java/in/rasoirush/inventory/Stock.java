package in.rasoirush.inventory;

import jakarta.persistence.*;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.QueryHints;

@Entity
class Stock {
    @Id @GeneratedValue Long id;
    String sku;
    String storeCode;
    int quantity;

    protected Stock() {}
    Stock(String sku, String storeCode, int quantity) { this.sku = sku; this.storeCode = storeCode; this.quantity = quantity; }
}

interface StockRepository extends JpaRepository<Stock, Long> {

    // A row lock (FOR NO KEY UPDATE on PostgreSQL): a second buyer waits for the first to commit
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Stock> findBySkuAndStoreCode(String sku, String storeCode);

    // Lock timeout 0 means NOWAIT: fail at once instead of queueing behind the lock
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @QueryHints(@QueryHint(name = "jakarta.persistence.lock.timeout", value = "0"))
    Optional<Stock> findNowaitBySkuAndStoreCode(String sku, String storeCode);
}
