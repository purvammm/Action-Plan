package in.rasoirush.inventory.report;

import static org.assertj.core.api.Assertions.assertThat;

import in.rasoirush.inventory.LedgerEntry;
import in.rasoirush.inventory.Sku;
import in.rasoirush.inventory.StockCounter;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

class ShelfReportTest {

    private static final Sku MILK = Sku.of("RR-SKU-0042");
    private static final Sku PANEER = Sku.of("RR-SKU-0107");

    private final List<LedgerEntry> ledger = new ArrayList<>();
    private final StockCounter counter = new StockCounter(ledger::add);

    @Test
    void listsWhatIsLeftOnEachShelf() {
        counter.restock(MILK, 14);
        counter.restock(PANEER, 6);
        counter.reserve(MILK, 2);

        assertThat(ShelfReport.render("PNQ-BANER", counter, List.of(MILK, PANEER))).isEqualTo("""
                PNQ-BANER
                RR-SKU-0042     12 left
                RR-SKU-0107      6 left
                """);
    }

    @Test
    void flagsAnEmptyShelf() {
        counter.restock(MILK, 1);
        counter.reserve(MILK, 1);

        assertThat(ShelfReport.render("PNQ-BANER", counter, List.of(MILK))).contains("RR-SKU-0042      0 left: RESTOCK");
        assertThat(ledger).hasSize(2);
    }
}
