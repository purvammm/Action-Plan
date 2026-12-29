package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.HashMap;
import java.util.Map;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Framework 7 API versioning with the API-Version header (lesson 4.6). */
@CatalogueTest
class VersioningTest {

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JdbcClient jdbc;

    @Autowired
    JsonMapper json;

    @Test
    void withoutAHeaderVersion10AnswersAndSaysItIsDeprecated() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042"))
                .hasStatusOk()
                .hasHeader("Deprecation", "@1799951400")
                .hasHeader("Sunset", "Wed, 30 Jun 2027 18:30:00 GMT")
                .bodyJson()
                .doesNotHavePath("$.packSize");
    }

    @Test
    void version20AddsPackSizeAndMrp() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042").header("API-Version", "2.0"))
                .hasStatusOk()
                .doesNotContainHeader("Deprecation")
                .bodyJson()
                .isStrictlyEqualTo("""
                        {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "category": "dairy", "price": 30.00,
                         "packSize": "500 ml", "mrp": 32.00}""");
    }

    @Test
    void version2MeansVersion20() {
        assertThat(this.mvc.get().uri("/products/RR-SKU-0042").header("API-Version", "2"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.packSize").isEqualTo("500 ml");
    }

    @Test
    void theListServesVersion20ItemsToo() {
        assertThat(this.mvc.get().uri("/products?limit=3").header("API-Version", "2.0"))
                .hasStatusOk()
                .bodyJson()
                .extractingPath("$.items[0].mrp").isNotNull();
    }

    @Test
    void everyFieldOfVersion10KeepsItsValueAndTypeInVersion20() throws Exception {
        Map<String, JsonNode> v1 = everyProduct("1.0");
        Map<String, JsonNode> v2 = everyProduct("2.0");

        assertThat(v2.keySet()).isEqualTo(v1.keySet()).hasSize(39);
        v1.forEach((sku, product) -> product.properties().forEach((field) -> assertThat(v2.get(sku).get(field.getKey()))
                .as("%s.%s", sku, field.getKey()).isEqualTo(field.getValue())));
    }

    @Test
    void writesAreTheSameInBothVersions() {
        this.jdbc.sql("delete from product where sku = 'RR-SKU-7101'").update();

        assertThat(this.mvc.post().uri("/products").header("API-Version", "2.0").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"sku": "RR-SKU-7101", "name": "Sabudana 500 g", "category": "staples", "price": 60.00,
                         "supplierGstin": "27AAICS1830B1ZQ"}"""))
                .hasStatus(HttpStatus.CREATED);
        this.jdbc.sql("delete from product where sku = 'RR-SKU-7101'").update();
    }

    private Map<String, JsonNode> everyProduct(String version) throws Exception {
        Map<String, JsonNode> products = new HashMap<>();
        String cursor = null;
        do {
            String uri = "/products?limit=50" + (cursor == null ? "" : "&cursor=" + cursor);
            String body = this.mvc.get().uri(uri).header("API-Version", version).exchange().getResponse()
                    .getContentAsString();
            JsonNode page = this.json.readTree(body);
            page.get("items").forEach((item) -> products.put(item.get("sku").asString(), item));
            cursor = page.get("next").isNull() ? null : page.get("next").asString();
        }
        while (cursor != null);
        return products;
    }
}
