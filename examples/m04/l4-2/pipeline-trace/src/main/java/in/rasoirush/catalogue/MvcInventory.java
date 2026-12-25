package in.rasoirush.catalogue;

import java.util.ArrayList;
import java.util.List;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.ApplicationContext;
import org.springframework.core.annotation.AnnotationAwareOrderComparator;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.handler.HandlerExceptionResolverComposite;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerAdapter;

/** Prints the beans DispatcherServlet will use, in the order it will try them. */
@Component
class MvcInventory implements ApplicationRunner {

    private final ApplicationContext context;

    MvcInventory(ApplicationContext context) {
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) {
        print("handler mappings", sorted(HandlerMapping.class).stream().map(m -> m.getClass().getSimpleName()).toList());
        List<String> resolvers = new ArrayList<>();
        for (HandlerExceptionResolver r : sorted(HandlerExceptionResolver.class)) {
            if (r instanceof HandlerExceptionResolverComposite composite) {
                composite.getExceptionResolvers().forEach(x -> resolvers.add(x.getClass().getSimpleName()));
            } else {
                resolvers.add(r.getClass().getSimpleName());
            }
        }
        print("exception resolvers", resolvers);
        RequestMappingHandlerAdapter adapter = context.getBean(RequestMappingHandlerAdapter.class);
        print("message converters", adapter.getMessageConverters().stream().map(c -> c.getClass().getSimpleName()).toList());
        System.out.printf("MVC %-21s %d%n", "argument resolvers", adapter.getArgumentResolvers().size());
        System.out.printf("MVC %-21s %d%n", "return value handlers", adapter.getReturnValueHandlers().size());
    }

    private <T> List<T> sorted(Class<T> type) {
        List<T> beans = new ArrayList<>(context.getBeansOfType(type).values());
        AnnotationAwareOrderComparator.sort(beans);
        return beans;
    }

    private static void print(String what, List<String> names) {
        System.out.printf("MVC %-21s %s%n", what, String.join(", ", names));
    }
}
