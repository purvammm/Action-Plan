package in.rasoirush.order;

import org.junit.jupiter.api.BeforeAll;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;

@WebMvcTest(OrderController.class)
@Import({ ShadowedSecurityConfig.class, OrderOwnerAuthorizationManager.class, OrderRepository.class })
class ShadowedRulesTest extends RuleProbes.Shadowed {

    @BeforeAll
    static void banner() {
        System.out.println("# ShadowedSecurityConfig: \"/orders/**\" authenticated() listed first");
    }
}
