package in.rasoirush.correlation;

import java.io.IOException;
import java.util.UUID;
import java.util.regex.Pattern;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.MDC;

import org.springframework.core.Ordered;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Gives every request one correlation ID: the caller's, if it is safe to log, otherwise a new UUID.
 * The ID goes into the MDC under {@value #MDC_KEY}, so the JSON log writes it on every line of the
 * request, and back to the caller in the same header.
 */
public class CorrelationIdFilter extends OncePerRequestFilter implements Ordered {

    /** The JSON field that log searches and dashboards use on every Rasoi Rush service. */
    public static final String MDC_KEY = "correlationId";

    // A caller-supplied value lands in every log line, so accept only a short, safe shape:
    // no spaces, quotes or line breaks that could forge or break a log line.
    private static final Pattern SAFE = Pattern.compile("[A-Za-z0-9-]{8,64}");

    private final String headerName;

    public CorrelationIdFilter(String headerName) {
        this.headerName = headerName;
    }

    public String getHeaderName() {
        return this.headerName;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        // STEP 2: give this request its correlation ID.
        //   1. Read the header named this.headerName. Keep its value only if SAFE matches it;
        //      otherwise (missing, too short, too long, spaces or line breaks) use UUID.randomUUID().
        //   2. Put the ID into the MDC under MDC_KEY, and set the same header on the response.
        //   3. Call chain.doFilter(request, response) inside try, and remove MDC_KEY in finally:
        //      this thread serves another request next.
        chain.doFilter(request, response);
    }

    /** Before every other filter, so even Spring Security's log lines carry the ID. */
    @Override
    public int getOrder() {
        return Ordered.HIGHEST_PRECEDENCE;
    }
}
