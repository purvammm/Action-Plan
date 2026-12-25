package in.rasoirush.catalogue;

import java.net.URI;
import java.util.List;

import org.jspecify.annotations.Nullable;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpRequest;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponse;
import org.springframework.web.servlet.config.annotation.ProblemDetailsConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Framework 7.1 options, switched on with catalogue.problems.render-all=true. */
@Configuration
@ConditionalOnBooleanProperty("catalogue.problems.render-all")
class ProblemConfig implements WebMvcConfigurer {

    @Override
    public void configureProblemDetails(ProblemDetailsConfigurer configurer) {
        configurer.renderUnhandledExceptions(true);     // opt-in: last-resort problem details
    }

    @Override
    public void addErrorResponseInterceptors(List<ErrorResponse.Interceptor> interceptors) {
        interceptors.add(new ErrorResponse.Interceptor() {
            @Override
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse) {
            }

            @Override   // 7.1 variant with the request: identify this occurrence by the correlation ID
            public void handleError(ProblemDetail detail, @Nullable ErrorResponse errorResponse, HttpRequest request) {
                String correlationId = request.getHeaders().getFirst("X-Correlation-Id");
                if (correlationId != null) {
                    detail.setInstance(URI.create("urn:rasoirush:correlation:" + correlationId));
                }
            }
        });
    }
}
