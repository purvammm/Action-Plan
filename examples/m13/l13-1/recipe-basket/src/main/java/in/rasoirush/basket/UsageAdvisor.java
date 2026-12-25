package in.rasoirush.basket;

import java.math.BigDecimal;
import java.math.RoundingMode;

import org.springframework.ai.chat.client.ChatClientRequest;
import org.springframework.ai.chat.client.ChatClientResponse;
import org.springframework.ai.chat.client.advisor.api.CallAdvisor;
import org.springframework.ai.chat.client.advisor.api.CallAdvisorChain;
import org.springframework.ai.chat.metadata.Usage;
import org.springframework.core.Ordered;

/** Logs the tokens of every ChatClient call and prices them with configured, illustrative rates. */
public class UsageAdvisor implements CallAdvisor {

    private static final BigDecimal MILLION = BigDecimal.valueOf(1_000_000);
    private final BigDecimal rupeesPerMillionInput;
    private final BigDecimal rupeesPerMillionOutput;

    public UsageAdvisor(BigDecimal rupeesPerMillionInput, BigDecimal rupeesPerMillionOutput) {
        this.rupeesPerMillionInput = rupeesPerMillionInput;
        this.rupeesPerMillionOutput = rupeesPerMillionOutput;
    }

    @Override
    public ChatClientResponse adviseCall(ChatClientRequest request, CallAdvisorChain chain) {
        ChatClientResponse response = chain.nextCall(request);
        Usage usage = response.chatResponse().getMetadata().getUsage();
        BigDecimal rupees = rupeesPerMillionInput.multiply(BigDecimal.valueOf(usage.getPromptTokens()))
                .add(rupeesPerMillionOutput.multiply(BigDecimal.valueOf(usage.getCompletionTokens())))
                .divide(MILLION, 4, RoundingMode.HALF_EVEN);
        System.out.printf("  [usage] %d prompt + %d completion tokens = ₹%s%n",
                usage.getPromptTokens(), usage.getCompletionTokens(), rupees.toPlainString());
        return response;
    }

    @Override
    public String getName() {
        return "UsageAdvisor";
    }

    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE + 50; // outermost: sees the usage summed over tool rounds and retries
    }
}
