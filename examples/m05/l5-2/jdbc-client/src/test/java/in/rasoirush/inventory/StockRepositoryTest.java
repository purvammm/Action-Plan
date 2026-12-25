package in.rasoirush.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase.Replace;
import org.springframework.boot.jdbc.test.autoconfigure.JdbcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.context.jdbc.SqlMergeMode;
import org.springframework.test.context.jdbc.SqlMergeMode.MergeMode;

@JdbcTest                                              // JDBC beans only, each test in a transaction that rolls back
@AutoConfigureTestDatabase(replace = Replace.NONE)     // keep the real PostgreSQL (a @ServiceConnection container on a laptop)
@Import(StockRepository.class)
@Sql("/fixtures/baner-last-packs.sql")                 // runs before every test, inside the test's transaction
@SqlMergeMode(MergeMode.MERGE)                         // method-level @Sql adds to this script instead of replacing it
class StockRepositoryTest {

    @Autowired
    StockRepository stock;

    @Test
    void reservesWhileStockLasts() {
        assertThat(stock.reserve("PNQ-BANER", "RR-SKU-0042", 2)).isTrue();
        assertThat(stock.find("PNQ-BANER", "RR-SKU-0042").orElseThrow().available()).isZero();
    }

    @Test
    void refusesToOversell() {
        assertThat(stock.reserve("PNQ-BANER", "RR-SKU-0042", 3)).isFalse();
        assertThat(stock.find("PNQ-BANER", "RR-SKU-0042").orElseThrow().reserved()).isEqualTo(1);
    }

    @Test
    @Sql(statements = "update stock set reserved = 3 where store_code = 'PNQ-BANER'")
    void soldOut() {
        assertThat(stock.reserve("PNQ-BANER", "RR-SKU-0042", 1)).isFalse();
    }
}
