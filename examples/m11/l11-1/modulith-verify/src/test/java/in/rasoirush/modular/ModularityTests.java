package in.rasoirush.modular;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class ModularityTests {

    ApplicationModules modules = ApplicationModules.of(RasoiRushApplication.class);

    @Test
    void verifiesModularStructure() {
        modules.forEach(System.out::println);
        modules.verify();
        System.out.println("verify(): no violations in " + modules.stream().count() + " modules");
    }
}
