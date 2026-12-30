package com.example.pravah.desk.it;

import com.example.pravah.desk.LabPaths;
import com.example.pravah.desk.ModelClients;
import java.time.Duration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.web.client.RestClient;

/**
 * The whole desk as one Spring Boot service on a random port, with PostgreSQL and Ollama from {@link DeskServices}
 * (Testcontainers, or native with -Pnative) and lab 8's MCP server from tools/desk_services.py. Every integration
 * test class shares one context, so the corpus is embedded once per run.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class DeskIT {

    @LocalServerPort
    int port;

    @DynamicPropertySource
    static void services(DynamicPropertyRegistry registry) {
        registry.add("desk.data-dir", () -> LabPaths.data().toString());
        registry.add("desk.embeddings.fixtures", () -> LabPaths.lab5Fixtures().toString());
        DeskServices.register(registry, DeskModelCalls.ollamaUrl());
    }

    /** The desk's HTTP API, as the advisers' screen calls it; a booking turn can take minutes on a CPU model. */
    RestClient desk() {
        return ModelClients.restClient(Duration.ofMinutes(15)).baseUrl("http://127.0.0.1:" + port).build();
    }
}
