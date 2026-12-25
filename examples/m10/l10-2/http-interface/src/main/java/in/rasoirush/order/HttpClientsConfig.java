package in.rasoirush.order;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.support.NotFoundRestClientAdapterDecorator;
import org.springframework.web.client.support.RestClientHttpServiceGroupConfigurer;
import org.springframework.web.service.registry.ImportHttpServices;
import tools.jackson.databind.json.JsonMapper;

@Configuration(proxyBeanMethods = false)
@ImportHttpServices(group = "inventory", types = InventoryClient.class)
class HttpClientsConfig {

    record InventoryProblem(String detail, Integer available) {}

    // Code-level settings for the "inventory" group; base URL, timeouts and
    // the API version come from spring.http.serviceclient.inventory.* properties.
    @Bean
    RestClientHttpServiceGroupConfigurer inventoryGroup(JsonMapper json) {
        return groups -> groups.filterByName("inventory").forEachGroup((group, client, proxyFactory) -> {
            client.defaultStatusHandler(status -> status.value() == 409, (request, response) -> {
                InventoryProblem problem = json.readValue(response.getBody(), InventoryProblem.class);
                throw new OutOfStockException(problem.detail(), problem.available());
            });
            proxyFactory.exchangeAdapterDecorator(NotFoundRestClientAdapterDecorator::new);
        });
    }
}
