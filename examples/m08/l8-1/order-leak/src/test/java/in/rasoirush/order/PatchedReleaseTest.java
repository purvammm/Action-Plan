package in.rasoirush.order;

import org.junit.jupiter.api.BeforeAll;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;

@SpringBootTest(properties = "rr.release=patched")
@AutoConfigureMockMvc
class PatchedReleaseTest extends AttackProbes {

    @BeforeAll
    static void banner() {
        System.out.println("# release: patched (after the incident)");
    }
}
