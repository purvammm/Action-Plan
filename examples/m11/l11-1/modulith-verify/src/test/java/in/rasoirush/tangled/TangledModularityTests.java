package in.rasoirush.tangled;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class TangledModularityTests {

    @Test
    void verifiesModularStructure() {
        ApplicationModules.of(RasoiRushApplication.class).verify();
    }
}
