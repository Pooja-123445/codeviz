package com.codeviz.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.util.Map;

@RestController
@RequestMapping("/api/teacher")
public class TeacherController {
    private final RestClient aiClient;

    public TeacherController(@Value("${codeviz.services.ai-url}") String aiUrl) {
        this.aiClient = RestClient.builder().baseUrl(aiUrl).build();
    }

    @PostMapping("/explain")
    public ResponseEntity<?> explain(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(aiClient.post().uri("/explain").body(body).retrieve().body(Map.class));
    }

    @PostMapping("/doubt")
    public ResponseEntity<?> doubt(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(aiClient.post().uri("/doubt").body(body).retrieve().body(Map.class));
    }

    @PostMapping("/translate")
    public ResponseEntity<?> translate(@RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(aiClient.post().uri("/translate").body(body).retrieve().body(Map.class));
    }
}
