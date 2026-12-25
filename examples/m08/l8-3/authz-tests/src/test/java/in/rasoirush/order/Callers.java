package in.rasoirush.order;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import java.util.Arrays;

import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

// Test callers: a JWT with a subject and the authorities the converter would have produced.
record Callers(String label, RequestPostProcessor token) {

    static Callers anonymous() {
        return new Callers("anonymous", request -> request);
    }

    static Callers as(String subject, String... authorities) {
        return new Callers(subject + " " + Arrays.toString(authorities),
                jwt().jwt(j -> j.subject(subject))
                     .authorities(Arrays.stream(authorities).<GrantedAuthority>map(SimpleGrantedAuthority::new).toList()));
    }

    @Override
    public String toString() {
        return label;
    }
}
