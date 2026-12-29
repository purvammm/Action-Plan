package in.rasoirush.catalogue;

import java.io.IOException;
import java.lang.reflect.Type;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequestEvent;
import jakarta.servlet.ServletRequestListener;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.jspecify.annotations.Nullable;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.MethodParameter;
import org.springframework.core.Ordered;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.validation.Errors;
import org.springframework.web.accept.ApiVersionHolder;
import org.springframework.validation.Validator;
import org.springframework.web.bind.WebDataBinder;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.InitBinder;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.HandlerExecutionChain;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.ModelAndView;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.mvc.method.annotation.RequestBodyAdviceAdapter;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Trace hooks, one per stage of the request path. Each only reports what it sees and lets the
 * request continue, as in the lesson's pipeline-trace example (examples/m04/l4-2/pipeline-trace).
 */
@Configuration(proxyBeanMethods = false)
class TracingConfig implements WebMvcConfigurer {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new TraceInterceptor());
    }

    /** A servlet filter ordered before Spring Security's chain (-100), once per request. */
    @Component
    static class TraceFilter extends OncePerRequestFilter implements Ordered {
        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            Trace.log("filter", "TraceFilter in: " + req.getMethod() + " " + req.getRequestURI());
            chain.doFilter(req, res);
            Trace.log("filter", "TraceFilter out: status " + res.getStatus());
        }

        @Override
        public int getOrder() { return -200; }
    }

    /** Marks the end of a request: Tomcat calls it after any ERROR dispatch too. */
    @Component
    static class TraceRequestListener implements ServletRequestListener {
        @Override
        public void requestDestroyed(ServletRequestEvent event) {
            Trace.finished();
        }
    }

    /** The first handler mapping DispatcherServlet asks; it finds nothing, so the real ones are asked next. */
    @Component
    static class TraceHandlerMapping implements HandlerMapping, Ordered {
        @Override
        public @Nullable HandlerExecutionChain getHandler(HttpServletRequest request) {
            Trace.log("dispatcher", "DispatcherServlet (" + request.getDispatcherType() + " dispatch) asks its handler mappings");
            return null;
        }

        @Override
        public int getOrder() { return Ordered.HIGHEST_PRECEDENCE; }
    }

    static class TraceInterceptor implements HandlerInterceptor {
        @Override
        public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
            String name = handler instanceof HandlerMethod hm
                    ? hm.getBeanType().getSimpleName() + "." + hm.getMethod().getName() : handler.getClass().getSimpleName();
            Object version = req.getAttribute(HandlerMapping.API_VERSION_ATTRIBUTE);
            if (version instanceof ApiVersionHolder holder) version = holder.getVersionIfPresent();
            Trace.log("mapping", "handler found: " + name + (version != null ? ", API version " + version : ""));
            Trace.log("interceptor", "HandlerInterceptor.preHandle (" + req.getDispatcherType() + ")");
            return true;
        }

        @Override
        public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object handler, @Nullable Exception ex) {
            Trace.log("interceptor", "HandlerInterceptor.afterCompletion (" + req.getDispatcherType() + "), status " + res.getStatus());
        }
    }

    /** Called by RequestResponseBodyMethodProcessor after a converter has read @RequestBody. */
    @ControllerAdvice
    static class TraceRequestBodyAdvice extends RequestBodyAdviceAdapter {
        @Override
        public boolean supports(MethodParameter p, Type type, Class<? extends HttpMessageConverter<?>> c) {
            return true;
        }

        @Override
        public Object afterBodyRead(Object body, HttpInputMessage in, MethodParameter p, Type type,
                Class<? extends HttpMessageConverter<?>> converter) {
            Trace.log("read", converter.getSimpleName() + " read " + body);
            return body;
        }
    }

    /** Adds a second validator to each binder; it runs after Bean Validation and reports its result. */
    @ControllerAdvice
    static class TraceValidation {
        @InitBinder
        void traceValidation(WebDataBinder binder) {
            if (binder.getTarget() == null) return;
            binder.addValidators(new Validator() {
                @Override
                public boolean supports(Class<?> type) { return true; }

                @Override
                public void validate(Object target, Errors errors) {
                    Trace.log("validate", "@Valid " + target.getClass().getSimpleName() + ": "
                            + (errors.hasErrors() ? errors.getErrorCount() + " violation(s): " + errors.getFieldErrors().stream()
                                    .map((e) -> e.getField() + " " + e.getDefaultMessage()).sorted().toList() : "no violations"));
                }
            });
        }
    }

    /** Called right before a converter writes the return value. */
    @ControllerAdvice
    static class TraceResponseBodyAdvice implements ResponseBodyAdvice<Object> {
        @Override
        public boolean supports(MethodParameter p, Class<? extends HttpMessageConverter<?>> c) {
            return true;
        }

        @Override
        public @Nullable Object beforeBodyWrite(@Nullable Object body, MethodParameter p, MediaType type,
                Class<? extends HttpMessageConverter<?>> converter, ServerHttpRequest req, ServerHttpResponse res) {
            Trace.log("write", converter.getSimpleName() + " writes " + (body == null ? "no body" : body.getClass().getSimpleName()) + " as " + type);
            return body;
        }
    }

    /** Runs first among the exception resolvers and only reports what it sees. */
    @Component
    static class TraceExceptionResolver implements HandlerExceptionResolver, Ordered {
        @Override
        public @Nullable ModelAndView resolveException(HttpServletRequest req, HttpServletResponse res,
                @Nullable Object handler, Exception ex) {
            Trace.log("resolvers", "exception resolvers get " + ex.getClass().getSimpleName() + ": " + ex.getMessage());
            return null;
        }

        @Override
        public int getOrder() { return Ordered.HIGHEST_PRECEDENCE; }
    }
}
