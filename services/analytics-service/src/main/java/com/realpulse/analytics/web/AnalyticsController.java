package com.realpulse.analytics.web;

import com.realpulse.analytics.service.AnalyticsService;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/analytics")
public class AnalyticsController {

    private final AnalyticsService service;

    public AnalyticsController(AnalyticsService service) {
        this.service = service;
    }

    @GetMapping("/heatmap")
    public Map<String, Object> heatmap(@RequestParam(required = false) String city) {
        return service.heatmap(city);
    }

    @GetMapping("/stats")
    public Map<String, Object> stats(@RequestParam(required = false) String city,
                                     @RequestParam(defaultValue = "24h") String period) {
        return service.stats(city, period);
    }

    @GetMapping("/trending")
    public List<Map<String, Object>> trending() {
        return service.trending();
    }
}
