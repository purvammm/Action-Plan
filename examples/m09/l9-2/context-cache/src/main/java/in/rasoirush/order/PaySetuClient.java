package in.rasoirush.order;

import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class PaySetuClient {

    private final RestClient http;

    public PaySetuClient(RestClient.Builder builder) {
        this.http = builder.baseUrl("https://sandbox.paysetu.example").build();
    }

    public String status(String orderNumber) {
        return http.get().uri("/v1/collect/{order}", orderNumber).retrieve().body(String.class);
    }
}
