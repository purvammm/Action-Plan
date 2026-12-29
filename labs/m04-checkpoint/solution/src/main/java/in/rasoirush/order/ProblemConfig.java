package in.rasoirush.order;

import java.net.URI;
import java.util.List;
import java.util.regex.Pattern;

import org.jspecify.annotations.Nullable;

import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpRequest;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponse;
import org.springframework.web.servlet.config.annotation.ProblemDetailsConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** instance from the gateway's correlation ID, on every problem detail (Framework 7.1, lesson 4.4). */
@Configuration(proxyBeanMethods = false)
class ProblemConfig implements WebMvcConfigurer {

    private static final Pattern SAFE_ID = Pattern.compile("[A-Za-z0-9-]{8,64}");

    @Override
    public void configureProblemDetails(ProblemDetailsConfigurer configurer) {
        configurer.renderUnhandledExceptions(true);   // a 500 without detail, never a stack trace
    }

    @Override
    public void addErrorResponseInterceptors(List<ErrorResponse.Interceptor> interceptors) {
        interceptors.add(new ErrorResponse.Interceptor() {

            @Override
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse) {
            }

            @Override
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse, HttpRequest request) {
                String id = request.getHeaders().getFirst("X-Correlation-Id");
                if (id != null && SAFE_ID.matcher(id).matches()) {
                    detail.setInstance(URI.create("urn:rasoirush:correlation:" + id));
                }
            }
        });
    }
}
