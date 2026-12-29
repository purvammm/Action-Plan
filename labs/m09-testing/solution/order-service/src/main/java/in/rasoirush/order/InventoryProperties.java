package in.rasoirush.order;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("inventory")
record InventoryProperties(String baseUrl) {
}
