package in.rasoirush.basket;

import java.util.regex.Pattern;

import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.api.CallAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisorChain;
import org.springframework.core.Ordered;

/** Masks Indian mobile numbers and e-mail addresses before a prompt leaves the service. */
public class PiiRedactionAdvisor implements CallAdvisor {

    private static final Pattern MOBILE = Pattern.compile("(?<!\\d)(\\+91[ -]?)?[6-9]\\d{4}[ -]?\\d{5}(?!\\d)");
    private static final Pattern EMAIL = Pattern.compile("[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+");

    @Override
    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        var prompt = request.prompt().augmentUserMessage(user -> user.mutate().text(redact(user.getText())).build());
        return chain.nextCall(request.mutate().prompt(prompt).build());
    }

    static String redact(String text) {
        return EMAIL.matcher(MOBILE.matcher(text).replaceAll("[mobile]")).replaceAll("[email]");
    }

    @Override
    public String getName() {
        return "PiiRedactionAdvisor";
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 100; // outside the tool-calling loop (+300)
    }
}
