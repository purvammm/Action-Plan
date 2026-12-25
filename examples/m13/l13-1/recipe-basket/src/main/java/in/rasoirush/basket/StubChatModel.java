package in.rasoirush.basket;

import java.util.List;
import java.util.Objects;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.messages.ToolResponseMessage;
import org.springframework.ai.chat.metadata.ChatResponseMetadata;
import org.springframework.ai.chat.metadata.DefaultUsage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.ChatOptions;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.model.tool.ToolCallingChatOptions;
import org.springframework.ai.tokenizer.JTokkitTokenCountEstimator;

/**
 * Stands in for Ollama or a hosted model. It prints what it receives and returns fixed
 * replies chosen by what the prompt contains. Token counts come from JTokkit's cl100k_base
 * encoding, an estimate; a real model reports its own counts.
 */
public class StubChatModel implements ChatModel {

    private static final String CHAI = """
            ```json
            {"dish": "Masala chai", "servings": 4, "lines": [
              {"sku": "RR-SKU-0042", "name": "Toned milk 500 ml", "quantity": 2},
              {"sku": "RR-SKU-0311", "name": "Assam tea 250 g", "quantity": 1},
              {"sku": "RR-SKU-0518", "name": "Ginger 100 g", "quantity": 1}]}
            ```""";
    private static final String LASSI = """
            {"dish": "Sweet lassi", "servings": 2, "lines": [
              {"sku": "RR-SKU-0207", "name": "Curd 400 g", "quantity": 1},
              {"sku": "RR-SKU-0120", "name": "Sugar 1 kg", "quantity": 1}]}""";

    private final AtomicInteger calls = new AtomicInteger();
    private final JTokkitTokenCountEstimator tokens = new JTokkitTokenCountEstimator();

    @Override
    public ChatOptions getOptions() {
        // ToolCallingChatOptions, so ChatClient can attach tool definitions to each request.
        return ToolCallingChatOptions.builder().model("stub-kitchen-1").build();
    }

    @Override
    public ChatResponse call(Prompt prompt) {
        calls.incrementAndGet();
        List<Message> messages = prompt.getInstructions();
        System.out.println("  [model] received " + messages.stream().map(m -> m.getMessageType().getValue()).toList());
        AssistantMessage reply = reply(prompt, messages.getLast());
        int in = messages.stream().mapToInt(m -> tokens.estimate(m.getText())).sum();
        int out = tokens.estimate(Objects.requireNonNullElse(reply.getText(), ""))
                + reply.getToolCalls().stream().mapToInt(c -> tokens.estimate(c.name() + c.arguments())).sum();
        return new ChatResponse(List.of(new Generation(reply)),
                ChatResponseMetadata.builder().model("stub-kitchen-1").usage(new DefaultUsage(in, out)).build());
    }

    private AssistantMessage reply(Prompt prompt, Message last) {
        if (last instanceof ToolResponseMessage toolResult) {
            String units = toolResult.getResponses().getFirst().responseData();
            return text("Yes, Baner has " + units + " packs of toned milk 500 ml (RR-SKU-0042, ₹30). I added 2 to your basket.");
        }
        String user = prompt.getUserMessage().getText();
        System.out.println("  [model] user text: \"" + user.lines().findFirst().orElse("") + "\"");
        if (user.contains("JSON Schema")) {
            long format = user.lines().dropWhile(l -> !l.startsWith("Your response should be in JSON")).count();
            System.out.println("  [model] + " + format + " lines of format instructions and JSON Schema");
            if (!user.contains("lassi")) {
                return text(CHAI);
            }
            if (!user.contains("validation failed")) {
                return text("Sure! A sweet lassi for 2 needs 400 g of curd and two spoons of sugar.");
            }
            String feedback = user.lines().filter(l -> l.contains("validation failed")).findFirst().orElse("");
            System.out.println("  [model] + feedback: \"" + feedback.substring(0, 60) + "...\"");
            return text(LASSI);
        }
        if (prompt.getOptions() instanceof ToolCallingChatOptions options
                && options.getToolCallbacks() != null && !options.getToolCallbacks().isEmpty()) {
            System.out.println("  [model] tools offered: "
                    + options.getToolCallbacks().stream().map(t -> t.getToolDefinition().name()).toList());
            var call = new AssistantMessage.ToolCall("call-1", "function", "checkStock",
                    "{\"sku\":\"RR-SKU-0042\",\"store\":\"PNQ-BANER\"}");
            System.out.println("  [model] replies with a tool call: checkStock " + call.arguments());
            return AssistantMessage.builder().toolCalls(List.of(call)).build();
        }
        return text("Try vermicelli kheer: toned milk (RR-SKU-0042), vermicelli and sugar, ready in 20 minutes.");
    }

    private static AssistantMessage text(String content) {
        return AssistantMessage.builder().content(content).build();
    }

    int calls() {
        return calls.get();
    }

    void resetCalls() {
        calls.set(0);
    }
}
