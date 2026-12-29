package in.rasoirush.order;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.service.registry.ImportHttpServices;

/**
 * Two HTTP service groups (lesson 10.2). Base URLs come from spring.http.serviceclient.<group>.*;
 * Boot builds each RestClient from its observed builder, so every call carries traceparent.
 */
@Configuration(proxyBeanMethods = false)
@ImportHttpServices(group = "catalogue", types = CatalogueClient.class)
@ImportHttpServices(group = "paysetu", types = PaySetuApi.class)
class HttpClientsConfig {
}
