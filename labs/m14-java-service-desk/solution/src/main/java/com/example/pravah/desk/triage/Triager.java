package com.example.pravah.desk.triage;

/** Ticket triage as the rest of the desk sees it: no framework types cross this interface. */
public interface Triager {

    /** "spring-ai" or "langchain4j": which engine answered. */
    String engine();

    DeskServiceRequest triage(Ticket ticket);
}
