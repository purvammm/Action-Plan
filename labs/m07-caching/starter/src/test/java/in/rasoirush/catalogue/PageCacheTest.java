package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;

/** Step 2: product pages in Redis, as JSON, with a TTL per entry (lessons 7.2 and 7.3). */
@CatalogueTest
class PageCacheTest {

    @Autowired ProductPages pages;
    @Autowired JdbcClient jdbc;
    @Autowired StringRedisTemplate redis;
    @Autowired CountingPageQuery query;

    @BeforeEach
    void reset() {
        TestSupport.reset(this.jdbc, this.redis, this.query);
    }

    @Test
    void theSecondReadComesFromRedis() {
        this.pages.page("RR-SKU-0042");
        this.pages.page("RR-SKU-0042");

        assertThat(this.query.loads()).as("loads from PostgreSQL").isEqualTo(1);
        assertThat(this.redis.hasKey("product-pages::RR-SKU-0042")).isTrue();
    }

    @Test
    void aPageIsStoredAsJsonForTenToTwelveMinutes() {
        this.pages.page("RR-SKU-0042");

        assertThat(this.redis.opsForValue().get("product-pages::RR-SKU-0042"))
                .startsWith("{\"sku\":\"RR-SKU-0042\"").doesNotContain("@class");
        assertThat(this.redis.getExpire("product-pages::RR-SKU-0042")).isBetween(590L, 720L);
    }

    @Test
    void pagesCachedTogetherExpireAtDifferentTimes() {
        List<String> skus = List.of("RR-SKU-0042", "RR-SKU-0107", "RR-SKU-0230", "RR-SKU-0311", "RR-SKU-0518",
                "RR-SKU-0725", "RR-SKU-0866", "RR-SKU-0901", "RR-SKU-0902", "RR-SKU-0903");
        Set<Long> ttls = new HashSet<>();
        for (String sku : skus) {
            this.pages.page(sku);
            ttls.add(this.redis.getExpire("product-pages::" + sku));
        }

        assertThat(ttls).as("distinct TTLs of 10 pages cached in the same second").hasSizeGreaterThan(1);
    }

    @Test
    void aMissingProductIsRememberedForThirtySeconds() {
        assertThat(this.pages.page("RR-SKU-9999")).isEmpty();
        assertThat(this.pages.page("RR-SKU-9999")).isEmpty();

        assertThat(this.query.loads()).as("loads for an unknown SKU").isEqualTo(1);
        assertThat(this.redis.getExpire("product-pages::RR-SKU-9999")).isBetween(1L, 30L);
    }
}
