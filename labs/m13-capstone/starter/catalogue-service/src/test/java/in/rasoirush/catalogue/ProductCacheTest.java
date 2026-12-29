package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.cache.CacheManager;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

@SpringBootTest(properties = {"spring.flyway.default-schema=catalogue_test", "spring.datasource.hikari.schema=catalogue_test",
        "spring.cache.redis.key-prefix=catalogue-test::"})
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ProductCacheTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    CacheManager caches;

    @Test
    void aReadFillsTheCacheAndAPriceChangeEvictsIt() {
        caches.getCache("products").evict("RR-SKU-0311");
        assertThat(mvc.get().uri("/products/RR-SKU-0311")).hasStatusOk()
                .bodyJson().isLenientlyEqualTo("{\"sku\": \"RR-SKU-0311\", \"name\": \"Curd 400 g\"}");
        assertThat(caches.getCache("products").get("RR-SKU-0311")).isNotNull();

        assertThat(mvc.put().uri("/products/RR-SKU-0311/price").contentType(MediaType.APPLICATION_JSON).content("{\"price\": 47.00}"))
                .hasStatusOk().bodyJson().extractingPath("$.price").isEqualTo(47.0);
        assertThat(mvc.get().uri("/products/RR-SKU-0311")).bodyJson().extractingPath("$.price").isEqualTo(47.0);
    }

    @Test
    void anUnknownSkuIsA404ProblemAndIsNotCached() {
        assertThat(mvc.get().uri("/products/RR-SKU-9999")).hasStatus(HttpStatus.NOT_FOUND)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON);
        assertThat(caches.getCache("products").get("RR-SKU-9999")).isNull();
    }
}
