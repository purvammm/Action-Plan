package com.example.pravah.desk;

import com.example.pravah.desk.DeskSettings.ModelSettings;
import java.net.http.HttpClient;
import java.time.Duration;
import org.springframework.ai.ollama.OllamaChatModel;
import org.springframework.ai.ollama.api.OllamaApi;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.ai.retry.TransientAiException;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/**
 * Spring AI model clients built by hand, for code that runs without the Spring context (unit tests and the recording
 * run). They follow the same rules as the service's properties: a read timeout long enough for a CPU model, and one
 * retry for I/O errors instead of Spring AI's default of ten.
 */
public final class ModelClients {

    private ModelClients() {
    }

    /** An Ollama chat model with the desk's settings. */
    public static OllamaChatModel ollamaChatModel(ModelSettings s) {
        return OllamaChatModel.builder()
                .ollamaApi(OllamaApi.builder().baseUrl(s.baseUrl()).restClientBuilder(restClient(s.timeout())).build())
                .options(OllamaChatOptions.builder()
                        .model(s.model())
                        .temperature(s.temperature())
                        .seed(s.seed())
                        .numPredict(s.numPredict())
                        .disableThinking()
                        .build())
                .retryTemplate(retryTemplate())
                .build();
    }

    /**
     * A RestClient on the JDK HTTP client with an explicit read timeout. Without it the client would be Reactor Netty's,
     * whose default 10-second read timeout cuts off a CPU model that is still loading or thinking.
     */
    public static RestClient.Builder restClient(Duration readTimeout) {
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(
                HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build());
        factory.setReadTimeout(readTimeout != null ? readTimeout : Duration.ofMinutes(5));
        return RestClient.builder().requestFactory(factory);
    }

    /** One retry after a second, for transient model errors and I/O failures only. */
    public static RetryTemplate retryTemplate() {
        return new RetryTemplate(RetryPolicy.builder()
                .maxRetries(1)
                .includes(TransientAiException.class)
                .includes(ResourceAccessException.class)
                .delay(Duration.ofSeconds(1))
                .build());
    }
}
