package com.seatsaathi.seatsearch;

import java.util.List;
import java.util.Map;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Returns a fixed seat map so the checkpoint can check that the image really serves traffic. */
@RestController
public class SeatController {

    @GetMapping("/api/seats")
    public Map<String, Object> seats(@RequestParam String route, @RequestParam String date) {
        return Map.of(
                "route", route,
                "date", date,
                "available", List.of("L10", "L11", "L12", "U04"),
                "fareInr", 1249);
    }
}
