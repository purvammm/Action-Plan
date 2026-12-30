package com.example.pravah.desk;

import com.example.pravah.desk.booking.BookingDesk;
import com.example.pravah.desk.booking.BookingTypes.AdviserDecision;
import com.example.pravah.desk.booking.BookingTypes.BookingRequest;
import com.example.pravah.desk.booking.BookingTypes.BookingTurn;
import com.example.pravah.desk.booking.PendingApprovals.ApprovalRefused;
import com.example.pravah.desk.rag.PolicyAnswers;
import com.example.pravah.desk.rag.PolicyAnswers.DeskAnswer;
import com.example.pravah.desk.triage.DeskServiceRequest;
import com.example.pravah.desk.triage.Ticket;
import com.example.pravah.desk.triage.Triager;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * The desk's HTTP API, which the advisers' screen calls. {@code engine} picks the Spring AI or the LangChain4j version
 * of a feature; both return the same types. The approval endpoint is the only way a booking runs: the adviser's
 * click, sent by the screen, never the model's text.
 */
@RestController
@RequestMapping("/api")
class DeskController {

    record TicketIn(String id, String text) {
    }

    record QuestionIn(String question) {
    }

    private final Map<String, Triager> triagers;
    private final Map<String, BookingDesk> desks;
    private final PolicyAnswers answers;

    DeskController(List<Triager> triagers, List<BookingDesk> desks, PolicyAnswers answers) {
        this.triagers = triagers.stream().collect(Collectors.toMap(Triager::engine, Function.identity()));
        this.desks = desks.stream().collect(Collectors.toMap(BookingDesk::engine, Function.identity()));
        this.answers = answers;
    }

    @PostMapping("/tickets/triage")
    DeskServiceRequest triage(@RequestParam(defaultValue = "spring-ai") String engine, @RequestBody TicketIn ticket) {
        return pick(triagers, engine).triage(Ticket.of(ticket.id(), ticket.text()));
    }

    @PostMapping("/answers")
    DeskAnswer answer(@RequestBody QuestionIn question) {
        return answers.answer(question.question());
    }

    @PostMapping("/bookings")
    BookingTurn book(@RequestParam(defaultValue = "spring-ai") String engine, @RequestBody BookingRequest request) {
        return pick(desks, engine).request(request);
    }

    @PostMapping("/bookings/approvals/{approvalId}")
    BookingTurn decide(@RequestParam(defaultValue = "spring-ai") String engine, @PathVariable String approvalId,
                       @RequestBody AdviserDecision decision) {
        return pick(desks, engine).decide(approvalId, decision);
    }

    @ExceptionHandler(ApprovalRefused.class)
    ResponseEntity<Map<String, String>> refused(ApprovalRefused e) {
        return ResponseEntity.status(e.status).body(Map.of("error", e.getMessage()));
    }

    private static <T> T pick(Map<String, T> engines, String engine) {
        T found = engines.get(engine);
        if (found == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "engine must be one of " + engines.keySet());
        }
        return found;
    }
}
