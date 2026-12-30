package com.example.pravah.desk;

import com.example.pravah.desk.booking.DeskMcpTools;
import com.example.pravah.desk.booking.LangChain4jBookingDesk;
import com.example.pravah.desk.booking.PendingApprovals;
import com.example.pravah.desk.booking.PravahGateway;
import com.example.pravah.desk.booking.SlotLedger;
import com.example.pravah.desk.booking.SpringAiBookingDesk;
import com.example.pravah.desk.rag.CorpusIngestor;
import com.example.pravah.desk.rag.RecordedVectors;
import com.example.pravah.desk.rag.RetrievalPromptEmbeddingModel;
import com.example.pravah.desk.triage.LangChain4jTriager;
import com.example.pravah.desk.triage.SpringAiTriager;
import dev.langchain4j.model.ollama.OllamaChatModel;
import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.client.transport.customizer.McpSyncHttpClientRequestCustomizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.document.Document;
import org.springframework.ai.embedding.BatchingStrategy;
import org.springframework.ai.mcp.McpToolFilter;
import org.springframework.ai.mcp.SyncMcpToolCallbackProvider;
import org.springframework.ai.model.tool.ToolCallingManager;
import org.springframework.ai.ollama.OllamaEmbeddingModel;
import org.springframework.ai.session.DefaultSessionService;
import org.springframework.ai.session.InMemorySessionRepository;
import org.springframework.ai.session.SessionService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;

/** The desk's beans: two triage engines, retrieval, two booking engines, and the MCP connection's rules. */
@Configuration
class DeskConfig {

    /** The only MCP tools that reach a model in this service: an allow-list by name, whatever the server offers. */
    static final Set<String> BOOKING_TOOLS = Set.of("find_slots", "book_slot");

    @Bean
    SpringAiTriager springAiTriager(ChatClient.Builder builder) {
        return new SpringAiTriager(builder);
    }

    @Bean
    LangChain4jTriager langChain4jTriager(DeskSettings settings) {
        return new LangChain4jTriager(settings.modelSettings());
    }

    /**
     * The auto-configured Ollama embedding model with the model card's query and document prompts, and lab 5's recorded
     * vectors for the inputs it recorded (desk.embeddings.recorded=false embeds everything live).
     */
    @Bean
    @Primary
    RetrievalPromptEmbeddingModel retrievalEmbeddingModel(OllamaEmbeddingModel ollama,
                                                          @Value("${desk.embeddings.recorded:true}") boolean useRecorded,
                                                          @Value("${desk.embeddings.fixtures}") String fixtures,
                                                          @Value("${spring.ai.ollama.embedding.model}") String model) {
        return new RetrievalPromptEmbeddingModel(ollama,
                useRecorded ? RecordedVectors.load(java.nio.file.Path.of(fixtures).toAbsolutePath().normalize(), model)
                        : RecordedVectors.none());
    }

    /**
     * Embedding requests of 16 chunks each. The default batches by an estimated 8,191 tokens, so one request can carry
     * most of the corpus and run for minutes on a busy CPU; small batches each return in seconds, well inside the
     * read timeout.
     */
    @Bean
    BatchingStrategy embeddingBatches() {
        return documents -> {
            List<List<Document>> batches = new ArrayList<>();
            for (int i = 0; i < documents.size(); i += 16) {
                batches.add(documents.subList(i, Math.min(i + 16, documents.size())));
            }
            return batches;
        };
    }

    @Bean
    McpToolFilter bookingToolsOnly() {
        return (connection, tool) -> BOOKING_TOOLS.contains(tool.name());
    }

    /**
     * Every request to lab 8's server carries the desk's access token (audience: that server; subject: the desk's
     * service account STF-JAVA-01). The token is the desk's own; it is never passed through from a user.
     */
    @Bean
    McpSyncHttpClientRequestCustomizer mcpBearerToken(@Value("${desk.mcp.token:}") String token) {
        return (request, method, endpoint, body, context) -> {
            if (!token.isBlank()) {
                request.header("Authorization", "Bearer " + token);
            }
        };
    }

    @Bean
    PravahGateway pravahGateway(List<McpSyncClient> clients) {
        return PravahGateway.over(clients.getFirst());
    }

    /** Session memory in memory for the lab; JdbcSessionRepository on the desk's PostgreSQL in production. */
    @Bean
    SessionService sessionService() {
        return DefaultSessionService.builder().sessionRepository(InMemorySessionRepository.builder().build()).build();
    }

    @Bean
    SpringAiBookingDesk springAiBookingDesk(ChatClient.Builder builder, ToolCallingManager toolCalling,
                                            SessionService sessions, SyncMcpToolCallbackProvider mcp,
                                            PravahGateway gateway, PendingApprovals approvals, SlotLedger ledger,
                                            DeskSettings settings) {
        return new SpringAiBookingDesk(builder, toolCalling, sessions,
                DeskMcpTools.forBooking(mcp.getToolCallbacks(), gateway, ledger), approvals, ledger, settings.todayText());
    }

    @Bean
    LangChain4jBookingDesk langChain4jBookingDesk(DeskSettings s, PravahGateway gateway, PendingApprovals approvals,
                                                  SlotLedger ledger) {
        var model = OllamaChatModel.builder()
                .baseUrl(s.ollamaUrl())
                .modelName(s.model())
                .temperature(s.temperature())
                .seed(s.seed())
                .numPredict(s.numPredict())
                .think(false)
                .timeout(s.timeout())
                .maxRetries(1)
                .build();
        return new LangChain4jBookingDesk(model, gateway, approvals, ledger, s.todayText());
    }

    /** Loads the corpus into pgvector on start-up when the table does not hold it yet. */
    @Bean
    ApplicationRunner ingestCorpus(CorpusIngestor ingestor, @Value("${desk.ingest-on-start:true}") boolean ingest) {
        return args -> {
            if (ingest) {
                ingestor.ingestIfEmpty();
            }
        };
    }
}
