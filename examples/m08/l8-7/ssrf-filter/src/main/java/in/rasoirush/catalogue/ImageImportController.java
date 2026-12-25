package in.rasoirush.catalogue;

import java.net.URI;

import org.springframework.boot.http.client.FilteredHostException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;

// A merchant pastes an image URL; catalogue-service downloads it. That is an SSRF entry point.
@RestController
class ImageImportController {

    record ImportRequest(URI url) {}

    record Imported(String sku, int bytes, String contentType, String preview) {}

    private final RestClient http;

    ImageImportController(RestClient.Builder builder) {   // Boot's builder carries the HttpClientSettings
        this.http = builder.build();
    }

    @PostMapping("/products/{sku}/image-imports")
    Imported importImage(@PathVariable String sku, @RequestBody ImportRequest request) {
        var response = http.get().uri(request.url()).retrieve().toEntity(byte[].class);
        byte[] body = response.getBody() == null ? new byte[0] : response.getBody();
        boolean text = body.length > 0 && body[0] >= 0x20 && body[0] < 0x7f;
        String preview = text ? new String(body, 0, Math.min(body.length, 40)) : "(binary)";
        return new Imported(sku, body.length, String.valueOf(response.getHeaders().getContentType()), preview);
    }

    @ExceptionHandler(FilteredHostException.class)
    ProblemDetail blocked(FilteredHostException ex) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT,
                "Image URL not allowed: " + ex.getMessage());
        problem.setTitle("Image import refused");
        return problem;
    }
}
