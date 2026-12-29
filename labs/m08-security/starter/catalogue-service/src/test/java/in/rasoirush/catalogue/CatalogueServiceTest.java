package in.rasoirush.catalogue;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;

/** One application context for all catalogue security tests: the whole service, the real SecurityConfig. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = { "spring.main.banner-mode=off", "logging.level.root=WARN" })
@AutoConfigureMockMvc
@Import(LocalKeycloak.class)
@interface CatalogueServiceTest {
}
