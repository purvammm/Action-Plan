package in.rasoirush.order;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ProblemDetailsConfigurer;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** Problem details for every failure (Framework 7.1, lesson 4.4). */
@Configuration(proxyBeanMethods = false)
class ProblemConfig implements WebMvcConfigurer {

    @Override
    public void configureProblemDetails(ProblemDetailsConfigurer configurer) {
        configurer.renderUnhandledExceptions(true);   // a 500 without detail, never a stack trace
    }
}
