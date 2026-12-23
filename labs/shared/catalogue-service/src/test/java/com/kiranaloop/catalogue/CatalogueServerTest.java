package com.kiranaloop.catalogue;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class CatalogueServerTest {
    private HttpServer server;
    private String base;
    private final HttpClient http = HttpClient.newHttpClient();

    @BeforeEach
    void start() throws Exception {
        server = new CatalogueServer("test", "ap-south-1a", false).start(0);
        base = "http://127.0.0.1:" + server.getAddress().getPort();
    }

    @AfterEach
    void stop() { server.stop(0); }

    private HttpResponse<String> get(String path) throws Exception {
        return http.send(HttpRequest.newBuilder(URI.create(base + path)).build(), HttpResponse.BodyHandlers.ofString());
    }

    @Test
    void healthIsOk() throws Exception {
        HttpResponse<String> r = get("/health");
        assertEquals(200, r.statusCode());
        assertEquals("ok", r.body());
    }

    @Test
    void listsProducts() throws Exception {
        HttpResponse<String> r = get("/api/products");
        assertEquals(200, r.statusCode());
        assertTrue(r.body().contains("\"id\":\"PR-ATTA-5KG\""));
        assertEquals("test", r.headers().firstValue("X-KL-Version").orElse(""));
    }

    @Test
    void unknownProductIs404() throws Exception {
        assertEquals(404, get("/api/products/PR-NOPE").statusCode());
    }

    @Test
    void failHealthReturns503() throws Exception {
        HttpServer broken = new CatalogueServer("3.0.0", "x", true).start(0);
        try {
            HttpResponse<String> r = http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + broken.getAddress().getPort() + "/health")).build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(503, r.statusCode());
        } finally {
            broken.stop(0);
        }
    }
}
