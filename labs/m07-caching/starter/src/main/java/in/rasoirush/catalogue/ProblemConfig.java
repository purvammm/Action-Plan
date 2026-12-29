package in.rasoirush.catalogue;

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

@Configuration(proxyBeanMethods = false)
class ProblemConfig implements WebMvcConfigurer {

    // The same safe shape the correlation-ID starter of lab 3 accepts.
    private static final Pattern SAFE_ID = Pattern.compile("[A-Za-z0-9-]{8,64}");

    /** Framework 7.1: anything no handler maps becomes a 500 problem detail without a detail. */
    @Override
    public void configureProblemDetails(ProblemDetailsConfigurer configurer) {
        configurer.renderUnhandledExceptions(true);
    }

    @Override
    public void addErrorResponseInterceptors(List<ErrorResponse.Interceptor> interceptors) {
        interceptors.add(new ErrorResponse.Interceptor() {

            @Override
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse) {
            }

            @Override
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse, HttpRequest request) {
                if (detail.getStatus() == 500 && detail.getType() == null) {   // no type means about:blank
                    detail.setType(ProblemType.INTERNAL_ERROR.type());
                    detail.setTitle(ProblemType.INTERNAL_ERROR.title());
                }
                String correlationId = request.getHeaders().getFirst("X-Correlation-Id");
                if (correlationId != null && SAFE_ID.matcher(correlationId).matches()) {
                    detail.setInstance(URI.create("urn:rasoirush:correlation:" + correlationId));
                }
            }
        });
    }
}
