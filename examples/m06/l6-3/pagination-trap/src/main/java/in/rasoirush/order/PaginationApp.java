package in.rasoirush.order;

import java.util.List;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootApplication
public class PaginationApp {

    public static void main(String[] args) {
        SpringApplication.run(PaginationApp.class, args).close();
    }

    static final Sort NEWEST_FIRST = Sort.by(Sort.Direction.DESC, "placedAt");

    @Bean
    ApplicationRunner demo(OrderRepository orders, TransactionTemplate tx, jakarta.persistence.EntityManager em) {
        return args -> {
            tx.executeWithoutResult(s -> OrderHistoryData.seed(em));
            tx.setReadOnly(true);
            PageRequest firstPage = PageRequest.of(0, 4, NEWEST_FIRST);
            long ananya = OrderHistoryData.ANANYA;
            for (String scenario : args.getNonOptionArgs()) {
                System.out.println("== " + scenario + ": page 1 of Ananya's 10 orders, 4 per page");
                SqlRecorder.start();
                List<Order> shown = tx.execute(s -> switch (scenario) {
                    case "fetch-page" -> orders.findByCustomerId(ananya, firstPage).getContent();
                    case "limit-in-memory" -> orders.findPageLimitInMemory(ananya, firstPage).getContent();
                    case "two-queries" -> {
                        Page<Long> ids = orders.findIdPage(ananya, firstPage);
                        yield orders.findByIdIn(ids.getContent(), NEWEST_FIRST);
                    }
                    default -> throw new IllegalArgumentException(scenario);
                });
                int statements = SqlRecorder.stopAndPrint();
                System.out.println("   page: " + shown.stream()
                        .map(o -> o.getOrderNumber().substring(12) + " (" + o.getLines().size() + " lines)").toList()
                        + ", statements: " + statements);
            }
        };
    }
}
