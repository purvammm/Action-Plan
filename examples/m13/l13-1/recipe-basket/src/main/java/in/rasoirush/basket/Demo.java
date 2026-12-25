package in.rasoirush.basket;

import java.math.BigDecimal;

import org.springframework.ai.chat.client.ChatClient;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

@Component
class Demo implements CommandLineRunner {

    private final ChatClient chat;
    private final StubChatModel model;
    private final StockTools stockTools;

    Demo(ChatClient.Builder builder, StubChatModel model, StockTools stockTools) {
        this.chat = builder
                .defaultSystem("You are the Rasoi Rush kitchen assistant. Suggest dishes made from products we sell.")
                // Illustrative rates in rupees per million tokens, from configuration in a real service.
                .defaultAdvisors(new UsageAdvisor(new BigDecimal("20"), new BigDecimal("80")), new PiiRedactionAdvisor())
                .build();
        this.model = model;
        this.stockTools = stockTools;
    }

    @Override
    public void run(String... args) {
        System.out.println("== 1. content(): plain text");
        String idea = chat.prompt().user("Suggest a dessert with toned milk.").call().content();
        System.out.println("  -> " + idea);

        System.out.println("== 2. entity(RecipeBasket.class): structured output into a record");
        RecipeBasket basket = chat.prompt().user("Make a basket for masala chai for 4.").call().entity(RecipeBasket.class);
        System.out.println("  -> " + basket.dish() + " for " + basket.servings() + ", " + basket.lines().size()
                + " lines, first " + basket.lines().getFirst());

        System.out.println("== 3. tools(stockTools): the model asks, the application runs the tool");
        model.resetCalls();
        String answer = chat.prompt().user("Is toned milk in stock at Baner? Add 2 packs if it is.")
                .tools(stockTools).call().content();
        System.out.println("  -> " + answer);
        System.out.println("  model calls for one ChatClient call: " + model.calls());

        System.out.println("== 4. the model ignores the format");
        try {
            chat.prompt().user("Make a basket for sweet lassi for 2.").call().entity(RecipeBasket.class);
        } catch (RuntimeException e) {
            System.out.println("  -> " + e.getClass().getName());
        }
        model.resetCalls();
        RecipeBasket retried = chat.prompt().user("Make a basket for sweet lassi for 2.").call()
                .entity(RecipeBasket.class, spec -> spec.validateSchema());
        System.out.println("  -> with validateSchema(): " + retried.dish() + ", after " + model.calls() + " model calls");

        System.out.println("== 5. an advisor masks personal data before the prompt leaves the service");
        chat.prompt().user("Chai for 2. Call me on 98220 12345 or mail ananya@example.com.").call().content();
    }
}
