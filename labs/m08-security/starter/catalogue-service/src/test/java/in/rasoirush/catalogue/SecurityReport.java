package in.rasoirush.catalogue;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.web.servlet.assertj.MvcTestResult;

/** Prints one ">>" line per request: what was sent, the status, and the reason the server gave. */
final class SecurityReport {

    private static final Pattern ERROR = Pattern.compile("error=\"([^\"]*)\"");
    private static final Pattern DESCRIPTION =
            Pattern.compile("error_description=\"(?:An error occurred while attempting to decode the Jwt: )?([^\"]*)\"");
    private static final Pattern PROBLEM = Pattern.compile("\"type\":\"https://api\\.rasoirush\\.in/problems/([a-z-]+)\"");
    private static final Pattern VALUE = Pattern.compile("\"value\":\"([^\"]*)\"");

    private SecurityReport() {
    }

    static MvcTestResult print(String request, MvcTestResult result) {
        MockHttpServletResponse response = result.getResponse();
        String origin = result.getMvcResult().getRequest().getHeader(HttpHeaders.ORIGIN);
        System.out.printf(">> %-46s %d %s%n", request, response.getStatus(), reason(response, origin != null));
        return result;
    }

    private static String reason(MockHttpServletResponse response, boolean crossOrigin) {
        String challenge = response.getHeader(HttpHeaders.WWW_AUTHENTICATE);
        if (challenge != null) {
            Matcher error = ERROR.matcher(challenge);
            if (!error.find()) {
                return "Bearer challenge without an error: no token was sent";
            }
            Matcher description = DESCRIPTION.matcher(challenge);
            boolean useful = response.getStatus() == 401 && description.find();
            return error.group(1) + (useful ? ": " + description.group(1) : "");
        }
        if (crossOrigin) {
            String allowed = response.getHeader(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN);
            return "Access-Control-Allow-Origin: " + (allowed == null ? "none" : allowed);
        }
        String body;
        try {
            body = response.getContentAsString(StandardCharsets.UTF_8);
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
        Matcher problem = PROBLEM.matcher(body);
        if (problem.find()) {
            return "problem " + problem.group(1);
        }
        Matcher value = VALUE.matcher(body);
        if (value.find()) {
            return "value " + value.group(1);
        }
        return body.length() > 64 ? body.substring(0, 64) + "..." : body;
    }
}
