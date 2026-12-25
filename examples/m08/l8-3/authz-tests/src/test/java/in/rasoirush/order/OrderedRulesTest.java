package in.rasoirush.order;

import org.junit.jupiter.api.BeforeAll;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;

@WebMvcTest(OrderController.class)
@Import({ SecurityConfig.class, OrderOwnerAuthorizationManager.class, OrderAccess.class, OrderRepository.class })
class OrderedRulesTest extends RuleProbes.Ordered {

    @BeforeAll
    static void banner() {
        System.out.println("# SecurityConfig: specific rules first");
    }
}
