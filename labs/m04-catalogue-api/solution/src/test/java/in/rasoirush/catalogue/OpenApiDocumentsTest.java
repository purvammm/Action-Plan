package in.rasoirush.catalogue;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/**
 * Writes the two contracts to target/openapi/, where verify.sh lints them with Spectral and diffs
 * them with oasdiff, and checks what a reviewer would check first.
 */
@CatalogueTest
class OpenApiDocumentsTest {

    static final Path DIR = Path.of("target", "openapi");

    @Autowired
    MockMvcTester mvc;

    @Autowired
    JsonMapper json;

    @Test
    void writesOneDocumentPerVersion() throws Exception {
        JsonNode v1 = document("v1");
        JsonNode v2 = document("v2");

        assertThat(v1.get("openapi").asString()).isEqualTo("3.1.0");
        assertThat(v1.at("/info/version").asString()).isEqualTo("1.0");
        assertThat(v2.at("/info/version").asString()).isEqualTo("2.0");
        assertThat(DIR.resolve("catalogue-v1.json")).exists();
        assertThat(DIR.resolve("catalogue-v2.json")).exists();
    }

    @Test
    void eachDocumentDescribesItsOwnProductShape() throws Exception {
        JsonNode v1 = document("v1").at("/components/schemas/ProductV1/properties");
        JsonNode v2 = document("v2").at("/components/schemas/ProductV2/properties");

        assertThat(v1.propertyNames()).containsExactlyInAnyOrder("sku", "name", "category", "price");
        assertThat(v2.propertyNames()).containsExactlyInAnyOrder("sku", "name", "category", "price", "packSize", "mrp");
    }

    @Test
    void everyErrorResponseIsAProblemDetail() throws Exception {
        for (String group : new String[] { "v1", "v2" }) {
            document(group).get("paths").properties().forEach((path) -> path.getValue().properties().forEach((op) ->
                    op.getValue().get("responses").properties().forEach((response) -> {
                        if (response.getKey().compareTo("400") >= 0) {
                            assertThat(response.getValue().at("/content/application~1problem+json").isMissingNode())
                                    .as("%s %s %s %s", group, op.getKey(), path.getKey(), response.getKey()).isFalse();
                        }
                    })));
        }
    }

    @Test
    void theVersionHeaderIsDescribedTheSameWayInBothDocuments() throws Exception {
        JsonNode v1 = document("v1").at("/paths/~1products~1{sku}/get/parameters");
        JsonNode v2 = document("v2").at("/paths/~1products~1{sku}/get/parameters");

        assertThat(v1).isEqualTo(v2);
    }

    private JsonNode document(String group) throws Exception {
        String body = this.mvc.get().uri("/v3/api-docs/" + group).exchange().getResponse().getContentAsString();
        JsonNode document = this.json.readTree(body);
        Files.createDirectories(DIR);
        Files.writeString(DIR.resolve("catalogue-" + group + ".json"),
                this.json.writerWithDefaultPrettyPrinter().writeValueAsString(document));
        return document;
    }
}
