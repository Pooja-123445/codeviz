package com.codeviz.controller;

import com.codeviz.entity.AnalysisReport;
import com.codeviz.entity.Submission;
import com.codeviz.entity.User;
import com.codeviz.repository.AnalysisReportRepository;
import com.codeviz.repository.SubmissionRepository;
import com.codeviz.repository.UserRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SubmissionController {
    private final SubmissionRepository submissionRepo;
    private final AnalysisReportRepository reportRepo;
    private final UserRepository userRepo;
    private final RestClient executionClient;
    private final ObjectMapper objectMapper;

    public SubmissionController(
            SubmissionRepository submissionRepo,
            AnalysisReportRepository reportRepo,
            UserRepository userRepo,
            ObjectMapper objectMapper,
            @Value("${codeviz.services.execution-url}") String executionUrl
    ) {
        this.submissionRepo = submissionRepo;
        this.reportRepo = reportRepo;
        this.userRepo = userRepo;
        this.objectMapper = objectMapper;
        this.executionClient = RestClient.builder().baseUrl(executionUrl).build();
    }

    public record CreateSubmissionRequest(
            String questionText,
            @NotBlank String sourceCode,
            String language
    ) {}

    @PostMapping("/submissions")
    public ResponseEntity<?> create(@Valid @RequestBody CreateSubmissionRequest req, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        User user = userRepo.findById(userId).orElseThrow(() -> new IllegalArgumentException("User not found"));

        Submission sub = new Submission();
        sub.setUser(user);
        sub.setQuestionText(req.questionText());
        sub.setSourceCode(req.sourceCode());
        sub.setLanguage(req.language() != null ? req.language() : "java");
        sub.setStatus("SUBMITTED");
        sub = submissionRepo.save(sub);

        return ResponseEntity.ok(Map.of(
                "id", sub.getId(),
                "status", sub.getStatus(),
                "createdAt", sub.getCreatedAt()
        ));
    }

    @GetMapping("/submissions")
    public List<Map<String, Object>> listMine(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        return submissionRepo.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "questionText", s.getQuestionText() == null ? "" : s.getQuestionText(),
                        "language", s.getLanguage(),
                        "status", s.getStatus(),
                        "createdAt", s.getCreatedAt()
                ))
                .toList();
    }

    @GetMapping("/submissions/{id}")
    public ResponseEntity<?> getOne(@PathVariable Long id, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        Submission sub = submissionRepo.findByIdAndUserId(id, userId).orElse(null);
        if (sub == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(Map.of(
                "id", sub.getId(),
                "questionText", sub.getQuestionText() == null ? "" : sub.getQuestionText(),
                "sourceCode", sub.getSourceCode(),
                "language", sub.getLanguage(),
                "status", sub.getStatus(),
                "createdAt", sub.getCreatedAt()
        ));
    }

    @PostMapping("/execution/{submissionId}")
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> execute(@PathVariable Long submissionId, Authentication auth) throws Exception {
        Long userId = (Long) auth.getPrincipal();
        Submission sub = submissionRepo.findByIdAndUserId(submissionId, userId).orElse(null);
        if (sub == null) {
            return ResponseEntity.notFound().build();
        }

        // Always delegate code execution to the isolated execution-service — NEVER execute inside Spring Boot!
        Map<String, Object> execResult = executionClient.post()
                .uri("/execute")
                .body(Map.of(
                        "sourceCode", sub.getSourceCode(),
                        "questionText", sub.getQuestionText() == null ? "" : sub.getQuestionText()
                ))
                .retrieve()
                .body(Map.class);

        if (execResult == null) {
            return ResponseEntity.internalServerError().body(Map.of("error", "Execution service returned empty response."));
        }

        AnalysisReport report = reportRepo.findBySubmissionId(sub.getId()).orElseGet(() -> {
            AnalysisReport r = new AnalysisReport();
            r.setSubmission(sub);
            return r;
        });
        report.setCompilationSuccess(Boolean.TRUE.equals(execResult.get("compilationSuccess")));
        report.setStdoutOutput(String.valueOf(execResult.getOrDefault("stdout", "")));
        report.setStderrOutput(String.valueOf(execResult.getOrDefault("stderr", "")));
        report.setIssuesJson(objectMapper.writeValueAsString(execResult.getOrDefault("issues", List.of())));
        report.setTraceJson(objectMapper.writeValueAsString(execResult));
        report.setTraceSource(String.valueOf(execResult.getOrDefault("traceSource", "EXECUTION_SERVICE")));
        Object complexityObj = execResult.get("complexity");
        if (complexityObj instanceof Map<?, ?> cMap) {
            report.setTimeComplexity(String.valueOf(cMap.get("time")));
            report.setSpaceComplexity(String.valueOf(cMap.get("space")));
        }
        reportRepo.save(report);

        sub.setStatus(report.isCompilationSuccess() ? "ANALYZED" : "COMPILE_ERROR");
        sub.setUpdatedAt(Instant.now());
        submissionRepo.save(sub);

        return ResponseEntity.ok(execResult);
    }

    @GetMapping("/execution/{submissionId}/trace")
    public ResponseEntity<?> getTrace(@PathVariable Long submissionId, Authentication auth) throws Exception {
        Long userId = (Long) auth.getPrincipal();
        Submission sub = submissionRepo.findByIdAndUserId(submissionId, userId).orElse(null);
        if (sub == null) {
            return ResponseEntity.notFound().build();
        }
        AnalysisReport report = reportRepo.findBySubmissionId(submissionId).orElse(null);
        if (report == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(objectMapper.readValue(report.getTraceJson(), Map.class));
    }
}
