package com.example.pravah.desk.booking;

import com.example.pravah.desk.Prompts;
import com.example.pravah.desk.booking.BookingTypes.AdviserDecision;
import com.example.pravah.desk.booking.BookingTypes.BookingRequest;
import com.example.pravah.desk.booking.BookingTypes.BookingTurn;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.messages.Message;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.model.tool.ToolCallDecision;
import org.springframework.ai.model.tool.ToolCallDecisions;
import org.springframework.ai.model.tool.ToolCallingChatOptions;
import org.springframework.ai.model.tool.ToolCallingManager;
import org.springframework.ai.model.tool.ToolExecutionResult;
import org.springframework.ai.session.SessionService;
import org.springframework.ai.session.advisor.SessionAdvisors;
import org.springframework.ai.tool.ToolCallback;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Bookings with Spring AI (lesson 14.2): a {@code ChatClient} with session memory inside the tool loop, lab 8's
 * find_slots and book_slot over MCP, and tool-call confirmation. When the model asks for book_slot, the
 * {@code ToolCallingManager} runs none of that reply's calls and the client returns the paused reply; the desk keeps
 * it on the server and shows the adviser a card. The adviser's decision, and only that, becomes the
 * {@code ToolCallDecision} for each call.
 */
public final class SpringAiBookingDesk implements BookingDesk {

    public static final String PROMPT = "desk-booking.v1";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final ChatClient chat;
    private final ToolCallingManager toolCalling;
    private final List<ToolCallback> tools;
    private final PendingApprovals approvals;
    private final SlotLedger ledger;
    private final String today;

    public SpringAiBookingDesk(ChatClient.Builder builder, ToolCallingManager toolCalling, SessionService sessions,
                               List<ToolCallback> tools, PendingApprovals approvals, SlotLedger ledger, String today) {
        this.chat = builder.clone().defaultAdvisors(SessionAdvisors.builder(sessions).build()).build();
        this.toolCalling = toolCalling;
        this.tools = List.copyOf(tools);
        this.approvals = approvals;
        this.ledger = ledger;
        this.today = today;
    }

    @Override
    public String engine() {
        return "spring-ai";
    }

    @Override
    public BookingTurn request(BookingRequest r) {
        String session = "spring-ai:" + r.requestId();          // one session per adviser request
        ChatResponse reply = chat.prompt()
                .system(s -> s.text(Prompts.load(PROMPT)).param("today", today))
                .user(u -> u.text("{message}").param("message", r.message()))
                .advisors(SessionAdvisors.session(session))
                .toolCallbacks(tools)
                .toolContext(Map.of(DeskMcpTools.REQUEST_ID, r.requestId()))
                .call()
                .chatResponse();
        return next(r.adviserId(), r.requestId(), session, reply);
    }

    @Override
    public BookingTurn decide(String approvalId, AdviserDecision decision) {
        PendingApprovals.Pending p = approvals.take(approvalId, engine(), decision.adviserId());
        ChatResponse paused = (ChatResponse) p.paused();
        ToolCallDecisions decisions = decisions(paused.getResult().getOutput(), p.cards(), decision);
        ToolCallingChatOptions options = ToolCallingChatOptions.builder()
                .toolCallbacks(tools).toolContext(Map.of(DeskMcpTools.REQUEST_ID, p.requestId())).build();
        ToolExecutionResult results = toolCalling.executeToolCalls(new Prompt(List.of(), options), paused, decisions);
        Message toolResults = results.conversationHistory().getLast();
        ChatResponse reply = chat.prompt()
                .system(s -> s.text(Prompts.load(PROMPT)).param("today", today))
                .messages(toolResults)                           // the session holds everything before it
                .advisors(SessionAdvisors.session(p.conversation()))
                .toolCallbacks(tools)
                .toolContext(Map.of(DeskMcpTools.REQUEST_ID, p.requestId()))
                .call()
                .chatResponse();
        return next(p.adviserId(), p.requestId(), p.conversation(), reply);
    }

    /**
     * Step 4: one {@code ToolCallDecision} for every call of the paused reply, in the order of
     * {@code ToolCallDecisions.toolCallKeys(paused)}. A book_slot call is allowed only when the adviser allowed it and
     * its card says find_slots offered the slot; otherwise it is denied with a message the model will read (the
     * adviser's reason, or why the desk refused). Every other call of the reply (find_slots) is allowed. Nothing in
     * the model's text counts: an "approved" written in the chat is not a decision.
     */
    static ToolCallDecisions decisions(AssistantMessage paused, List<BookingCard> cards, AdviserDecision decision) {
        // STEP 4 BEGIN
        List<String> keys = ToolCallDecisions.toolCallKeys(paused);
        List<ToolCallDecision> out = new ArrayList<>();
        for (int i = 0; i < keys.size(); i++) {
            AssistantMessage.ToolCall call = paused.getToolCalls().get(i);
            String key = keys.get(i);
            if (!call.name().equals("book_slot")) {
                out.add(ToolCallDecision.allow(key));
                continue;
            }
            BookingCard card = cards.stream().filter(c -> c.callId().equals(key)).findFirst().orElse(null);
            if (card != null && card.offered() && decision.allow()) {
                out.add(ToolCallDecision.allow(key));
            } else if (card == null || !card.offered()) {
                out.add(ToolCallDecision.deny(key, "The desk did not book it: find_slots never offered this slot."
                        + " Do not book it again."));
            } else {
                out.add(ToolCallDecision.deny(key, "The adviser declined this booking"
                        + (decision.reason() == null || decision.reason().isBlank() ? "" : ": " + decision.reason())
                        + ". Do not book it again."));
            }
        }
        return new ToolCallDecisions(out);
        // STEP 4 END
    }

    /** A paused reply becomes cards for the adviser; any other reply is the answer. */
    private BookingTurn next(String adviserId, String requestId, String session, ChatResponse reply) {
        if (reply == null || reply.getResult() == null) {
            throw new IllegalStateException("no reply from the model");
        }
        if (!ToolCallDecisions.isAwaitingDecision(reply)) {
            String text = reply.getResult().getOutput().getText();
            return BookingTurn.answered(engine(), text == null ? "" : text.strip(), ledger.bookings(requestId));
        }
        AssistantMessage paused = reply.getResult().getOutput();
        List<String> keys = ToolCallDecisions.toolCallKeys(paused);
        List<BookingCard> cards = new ArrayList<>();
        for (int i = 0; i < keys.size(); i++) {
            AssistantMessage.ToolCall call = paused.getToolCalls().get(i);
            if (call.name().equals("book_slot")) {
                JsonNode args = JSON.readTree(call.arguments());
                String slot = args.path("slot_id").asString(null);
                cards.add(BookingCard.of(keys.get(i), slot, args.path("vehicle_id").asString(null),
                        args.path("service_type").asString(null), ledger.wasOffered(requestId, slot)));
            }
        }
        PendingApprovals.Pending p = approvals.put(engine(), adviserId, requestId, session, reply, cards);
        return BookingTurn.awaiting(engine(), p.id(), cards, ledger.bookings(requestId));
    }
}
