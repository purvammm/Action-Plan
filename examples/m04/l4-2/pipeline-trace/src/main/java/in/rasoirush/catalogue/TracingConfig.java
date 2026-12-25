package in.rasoirush.catalogue;

import java.io.IOException;
import java.lang.reflect.Type;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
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
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.ModelAndView;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.mvc.method.annotation.RequestBodyAdviceAdapter;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

@Configuration
class TracingConfig implements WebMvcConfigurer {

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new TraceInterceptor());
    }

    /** A servlet filter: runs before DispatcherServlet, once per request. */
    @Component
    static class TraceFilter extends OncePerRequestFilter {
        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            Trace.log("filter", "in  " + req.getMethod() + " " + req.getRequestURI());
            chain.doFilter(req, res);
            Trace.log("filter", "out " + res.getStatus());
        }
    }

    /** A handler interceptor: runs inside DispatcherServlet, around the chosen handler. */
    static class TraceInterceptor implements HandlerInterceptor {
        @Override
        public boolean preHandle(HttpServletRequest req, HttpServletResponse res, Object handler) {
            String name = handler instanceof HandlerMethod hm
                    ? hm.getBeanType().getSimpleName() + "." + hm.getMethod().getName() : handler.getClass().getSimpleName();
            Trace.log("interceptor", "preHandle " + req.getDispatcherType() + " -> " + name);
            return true;
        }

        @Override
        public void afterCompletion(HttpServletRequest req, HttpServletResponse res, Object handler,
                @Nullable Exception ex) {
            Trace.log("interceptor", "afterCompletion " + req.getDispatcherType() + " status=" + res.getStatus());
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
            Trace.log("read", converter.getSimpleName() + " -> " + body.getClass().getSimpleName());
            return body;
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
            Trace.log("write", converter.getSimpleName() + " as " + type);
            return body;
        }
    }

    /** Runs first among the exception resolvers and only reports what it sees. */
    @Component
    static class TraceExceptionResolver implements HandlerExceptionResolver, Ordered {
        @Override
        public @Nullable ModelAndView resolveException(HttpServletRequest req, HttpServletResponse res,
                @Nullable Object handler, Exception ex) {
            Trace.log("resolvers", "handling " + ex.getClass().getSimpleName());
            return null; // let the next resolver decide
        }

        @Override
        public int getOrder() {
            return Ordered.HIGHEST_PRECEDENCE;
        }
    }
}
