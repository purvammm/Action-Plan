package in.rasoirush.inventory;

import java.util.Arrays;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

// A @Component, not a @Bean method on the application class: test slices such as
// @JdbcTest skip scanned components, so this demo does not run inside the tests.
@Component
class StockDemo implements ApplicationRunner {

    private final StockRepository stock;

    StockDemo(StockRepository stock) {
        this.stock = stock;
    }

    @Override
    public void run(ApplicationArguments args) {
        List<StockLine> lines = stock.findBySku("RR-SKU-0042");
        System.out.println(">> findBySku: " + lines.size() + " rows, first " + lines.getFirst());
        System.out.println(">> find unknown store: " + stock.find("PNQ-AUNDH", "RR-SKU-0042"));
        System.out.println(">> reserve 2 at PNQ-BANER: " + stock.reserve("PNQ-BANER", "RR-SKU-0042", 2));
        System.out.println(">> reserve 30 at PNQ-BANER: " + stock.reserve("PNQ-BANER", "RR-SKU-0042", 30));
        System.out.println(">> PNQ-BANER available: "
                + stock.find("PNQ-BANER", "RR-SKU-0042").orElseThrow().available());
        long id = stock.recordMovement(new StockMovement("PNQ-BANER", "RR-SKU-0042", -2, "RESERVED"));
        System.out.println(">> generated movement id: " + id);
        int[] counts = stock.recordMovements(List.of(
                new StockMovement("PNQ-BANER", "RR-SKU-0042", 24, "RECEIVED"),
                new StockMovement("BLR-HSR", "RR-SKU-0042", 36, "RECEIVED"),
                new StockMovement("HYD-GACHI", "RR-SKU-0042", -1, "DAMAGED")));
        System.out.println(">> batch update counts: " + Arrays.toString(counts));
    }
}
