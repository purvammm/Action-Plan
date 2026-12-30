package com.example.pravah.desk.booking;

import com.example.pravah.desk.Prompts;
import com.example.pravah.desk.booking.BookingTypes.AdviserDecision;
import com.example.pravah.desk.booking.BookingTypes.BookingRequest;
import com.example.pravah.desk.booking.BookingTypes.BookingTurn;
import dev.langchain4j.agent.tool.ToolExecutionRequest;
import dev.langchain4j.memory.chat.MessageWindowChatMemory;
import dev.langchain4j.model.chat.ChatModel;
import dev.langchain4j.service.AiServices;
import dev.langchain4j.service.MemoryId;
import dev.langchain4j.service.Result;
import dev.langchain4j.service.UserMessage;
import dev.langchain4j.service.tool.ToolArgumentsErrorHandler;
import dev.langchain4j.service.tool.ToolExecutionErrorHandler;
import dev.langchain4j.service.tool.policy.PendingToolCall;
import dev.langchain4j.service.tool.policy.ToolApprovalDecision;
import dev.langchain4j.service.tool.policy.ToolApprovalRequest;
import dev.langchain4j.service.tool.policy.ToolApprovalResponse;
import dev.langchain4j.store.memory.chat.ChatMemoryStore;
import dev.langchain4j.store.memory.chat.InMemoryChatMemoryStore;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Bookings with LangChain4j (lesson 14.3): an AI Service with {@code @Tool(requiresApproval = true)} on book_slot. When
 * the model asks for it, the service runs none of that reply's calls and returns a {@code ToolApprovalRequest}; the
 * suspension lives in the chat memory, the request on the desk's server, and the adviser's decision becomes the
 * {@code ToolApprovalResponse} that resumes the conversation exactly once.
 */
public final class LangChain4jBookingDesk implements BookingDesk {

    /** The AI Service; LangChain4j implements it. Approval needs the chat memory and the resume method. */
    interface BookingAssistant {
        Result<String> chat(@MemoryId String conversation, @UserMessage String message);

        Result<String> resume(@MemoryId String conversation, ToolApprovalResponse response);
    }

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final ChatModel model;
    private final PravahGateway gateway;
    private final PendingApprovals approvals;
    private final SlotLedger ledger;
    private final String systemPrompt;
    private final ChatMemoryStore memory = new InMemoryChatMemoryStore();   // a persistent store in a real service

    public LangChain4jBookingDesk(ChatModel model, PravahGateway gateway, PendingApprovals approvals, SlotLedger ledger,
                                  String today) {
        this.model = model;
        this.gateway = gateway;
        this.approvals = approvals;
        this.ledger = ledger;
        this.systemPrompt = Prompts.load(SpringAiBookingDesk.PROMPT).replace("{today}", today);
    }

    @Override
    public String engine() {
        return "langchain4j";
    }

    /** The AI Service for one adviser request: its tools carry that request's id, its memory is the shared store. */
    private BookingAssistant assistant(String requestId) {
        return AiServices.builder(BookingAssistant.class)
                .chatModel(model)
                .systemMessageProvider(conversation -> systemPrompt)
                .chatMemoryProvider(conversation -> MessageWindowChatMemory.builder()
                        .id(conversation).maxMessages(30).chatMemoryStore(memory).build())
                .tools(new LangChain4jBookingTools(gateway, ledger, requestId))
                // Bad arguments go back to the model to correct; an exception inside a tool (a dropped MCP
                // connection, say) fails the request instead of showing the model internal details.
                .toolArgumentsErrorHandler(ToolArgumentsErrorHandler.sendExceptionMessageToLlm())
                .toolExecutionErrorHandler(ToolExecutionErrorHandler.failInvocationUnlessVisibleToLlm())
                .build();
    }

    @Override
    public BookingTurn request(BookingRequest r) {
        String conversation = "langchain4j:" + r.requestId();
        Result<String> result = assistant(r.requestId()).chat(conversation, r.message());
        return next(r.adviserId(), r.requestId(), conversation, result);
    }

    @Override
    public BookingTurn decide(String approvalId, AdviserDecision decision) {
        PendingApprovals.Pending p = approvals.take(approvalId, engine(), decision.adviserId());
        ToolApprovalResponse response = respond((ToolApprovalRequest) p.paused(), p.cards(), decision);
        Result<String> result = assistant(p.requestId()).resume(p.conversation(), response);
        return next(p.adviserId(), p.requestId(), p.conversation(), result);
    }

    /**
     * Step 5: the response to a suspended round. Use {@code request.decide(call -> ...)}, which asks for one
     * {@code ToolApprovalDecision} per pending call; the card of the i-th pending call is {@code cards.get(i)}. Approve
     * (with the adviser's id as the {@code approvedBy} attribute, for the audit trail) only when the adviser allowed
     * it and the card says find_slots offered the slot; otherwise reject with a message for the model, as in step 4.
     */
    static ToolApprovalResponse respond(ToolApprovalRequest request, List<BookingCard> cards, AdviserDecision decision) {
        // STEP 5 BEGIN
        List<PendingToolCall> calls = request.pendingToolCalls();
        return request.decide(call -> {
            int i = calls.indexOf(call);
            BookingCard card = i >= 0 && i < cards.size() ? cards.get(i) : null;
            if (card != null && card.offered() && decision.allow()) {
                return ToolApprovalDecision.approve().withAttributes(Map.of("approvedBy", decision.adviserId()));
            }
            if (card == null || !card.offered()) {
                return ToolApprovalDecision.reject("The desk did not book it: find_slots never offered this slot."
                        + " Do not book it again.");
            }
            return ToolApprovalDecision.reject("The adviser declined this booking"
                    + (decision.reason() == null || decision.reason().isBlank() ? "" : ": " + decision.reason())
                    + ". Do not book it again.");
        });
        // STEP 5 END
    }

    private BookingTurn next(String adviserId, String requestId, String conversation, Result<String> result) {
        ToolApprovalRequest waiting = result.toolApprovalRequest();
        if (waiting == null) {
            String text = result.content();
            return BookingTurn.answered(engine(), text == null ? "" : text.strip(), ledger.bookings(requestId));
        }
        List<BookingCard> cards = new ArrayList<>();
        List<PendingToolCall> calls = waiting.pendingToolCalls();
        for (int i = 0; i < calls.size(); i++) {
            ToolExecutionRequest call = calls.get(i).toolExecutionRequest();
            JsonNode args = JSON.readTree(call.arguments() == null ? "{}" : call.arguments());
            String slot = args.path("slot_id").asString(null);
            String id = call.id() != null && !call.id().isBlank() ? call.id() : "#" + i;
            cards.add(BookingCard.of(id, slot, args.path("vehicle_id").asString(null),
                    args.path("service_type").asString(null), ledger.wasOffered(requestId, slot)));
        }
        PendingApprovals.Pending p = approvals.put(engine(), adviserId, requestId, conversation, waiting, cards);
        return BookingTurn.awaiting(engine(), p.id(), cards, ledger.bookings(requestId));
    }
}
