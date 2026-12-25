package in.rasoirush.cli;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

class MainTest {

    @Test
    void printsAnanyasBillAsJson() {
        assertThat(Main.billJson(List.of("RR-SKU-0042=2", "RR-SKU-0107=1"))).isEqualTo(
                "{\"lines\":[{\"sku\":\"RR-SKU-0042\",\"name\":\"Toned milk 500 ml\",\"quantity\":2,\"amount\":\"60.00\"},"
                        + "{\"sku\":\"RR-SKU-0107\",\"name\":\"Paneer 200 g\",\"quantity\":1,\"amount\":\"95.00\"}],"
                        + "\"subtotal\":\"155.00\",\"gst\":\"7.75\",\"delivery\":\"25.00\",\"total\":\"187.75\"}");
    }

    @Test
    void rejectsAnUnknownSku() {
        assertThatThrownBy(() -> Main.billJson(List.of("RR-SKU-9999=1")))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("unknown SKU RR-SKU-9999");
    }
}
