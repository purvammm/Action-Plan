package in.rasoirush.bff;

import java.util.Base64;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClient;
import org.springframework.security.oauth2.client.OAuth2AuthorizedClientService;
import org.springframework.security.oauth2.client.annotation.RegisteredOAuth2AuthorizedClient;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

import tools.jackson.databind.json.JsonMapper;

@SpringBootApplication
@RestController
public class WebBffApplication {

    private final OAuth2AuthorizedClientService store;

    WebBffApplication(OAuth2AuthorizedClientService store) {
        this.store = store;
    }

    public static void main(String[] args) {
        SpringApplication.run(WebBffApplication.class, args);
    }

    record Me(String user, String name, String accessTokenFor, String accessTokenKeptIn) {}

    record Added(String sku, int quantity) {}

    @GetMapping("/api/me")
    Me me(@AuthenticationPrincipal OidcUser user,
          @RegisteredOAuth2AuthorizedClient("keycloak") OAuth2AuthorizedClient client) {
        // where Boot keeps the tokens: an OAuth2AuthorizedClientService bean on the server
        String payload = client.getAccessToken().getTokenValue().split("\\.")[1];
        var aud = JsonMapper.builder().build().readTree(Base64.getUrlDecoder().decode(payload)).get("aud");
        return new Me(user.getPreferredUsername(), user.getFullName(), aud.isArray() ? aud.toString() : aud.asString(),
                "server: " + store.getClass().getSimpleName());
    }

    @PostMapping("/api/basket/items")
    Added add() {
        return new Added("RR-SKU-0042", 2);
    }
}
