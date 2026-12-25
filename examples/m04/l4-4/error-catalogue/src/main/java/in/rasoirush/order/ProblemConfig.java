package in.rasoirush.order;

import java.net.URI;
import java.util.List;

import org.jspecify.annotations.Nullable;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpRequest;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponse;
import org.springframework.web.servlet.config.annotation.ProblemDetailsConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
class ProblemConfig implements WebMvcConfigurer {

    @Override
    public void configureProblemDetails(ProblemDetailsConfigurer configurer) {
        configurer.renderUnhandledExceptions(true);   // anything not mapped: a 500 without detail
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
                    detail.setTitle("Internal error");
                }
                String correlationId = request.getHeaders().getFirst("X-Correlation-Id");
                if (correlationId != null) {
                    detail.setInstance(URI.create("urn:rasoirush:correlation:" + correlationId));
                }
            }
        });
    }
}
