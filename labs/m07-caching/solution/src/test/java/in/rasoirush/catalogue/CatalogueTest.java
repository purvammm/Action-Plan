package in.rasoirush.catalogue;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;

/** One application context for every test class: one PostgreSQL and one Valkey on a laptop. */
@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
@SpringBootTest(properties = {
        "spring.main.banner-mode=off",
        "logging.level.root=WARN",
        // Flyway 12.11 warns that PostgreSQL 19 is newer than the versions it was verified with.
        "logging.level.org.flywaydb.core.internal.database.base.Database=ERROR" })
@AutoConfigureMockMvc
@Import({ TestcontainersConfiguration.class, TestSupport.class })
@interface CatalogueTest {
}
