package in.rasoirush.order;

import org.junit.jupiter.api.BeforeAll;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;

@SpringBootTest(properties = "rr.release=launch-week")
@AutoConfigureMockMvc
class LaunchWeekReleaseTest extends AttackProbes {

    @BeforeAll
    static void banner() {
        System.out.println("# release: launch-week (as shipped)");
    }
}
