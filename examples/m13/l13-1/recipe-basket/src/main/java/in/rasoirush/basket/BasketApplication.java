package in.rasoirush.basket;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class BasketApplication {

    public static void main(String[] args) {
        SpringApplication.run(BasketApplication.class, args);
    }

    // No LLM runs in the build sandbox, so this bean stands in for Ollama or a hosted model.
    // Boot's auto-configured ChatClient.Builder picks up whichever ChatModel bean exists.
    @Bean
    StubChatModel chatModel() {
        return new StubChatModel();
    }
}
