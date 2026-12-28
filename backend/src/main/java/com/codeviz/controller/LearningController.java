package com.codeviz.controller;

import com.codeviz.entity.SavedLesson;
import com.codeviz.entity.Submission;
import com.codeviz.entity.User;
import com.codeviz.repository.SavedLessonRepository;
import com.codeviz.repository.SubmissionRepository;
import com.codeviz.repository.UserRepository;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/learning")
public class LearningController {
    private final SubmissionRepository submissionRepo;
    private final SavedLessonRepository savedLessonRepo;
    private final UserRepository userRepo;

    public LearningController(
            SubmissionRepository submissionRepo,
            SavedLessonRepository savedLessonRepo,
            UserRepository userRepo
    ) {
        this.submissionRepo = submissionRepo;
        this.savedLessonRepo = savedLessonRepo;
        this.userRepo = userRepo;
    }

    @GetMapping("/history")
    public List<Map<String, Object>> history(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        return submissionRepo.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "questionText", s.getQuestionText() == null ? "" : s.getQuestionText(),
                        "status", s.getStatus(),
                        "createdAt", s.getCreatedAt()
                ))
                .toList();
    }

    @GetMapping("/saved-lessons")
    public List<Map<String, Object>> savedLessons(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        return savedLessonRepo.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(sl -> Map.<String, Object>of(
                        "id", sl.getId(),
                        "submissionId", sl.getSubmission().getId(),
                        "questionText", sl.getSubmission().getQuestionText() == null ? "" : sl.getSubmission().getQuestionText(),
                        "note", sl.getNote() == null ? "" : sl.getNote(),
                        "createdAt", sl.getCreatedAt()
                ))
                .toList();
    }

    @PostMapping("/saved-lessons")
    public ResponseEntity<?> saveLesson(@RequestBody Map<String, Object> req, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        Long submissionId = Long.valueOf(String.valueOf(req.get("submissionId")));
        String note = String.valueOf(req.getOrDefault("note", ""));

        Submission sub = submissionRepo.findByIdAndUserId(submissionId, userId).orElse(null);
        if (sub == null) {
            return ResponseEntity.notFound().build();
        }
        User user = userRepo.findById(userId).orElseThrow();
        SavedLesson sl = savedLessonRepo.findByUserIdAndSubmissionId(userId, submissionId).orElseGet(() -> {
            SavedLesson created = new SavedLesson();
            created.setUser(user);
            created.setSubmission(sub);
            return created;
        });
        sl.setNote(note);
        sl = savedLessonRepo.save(sl);
        return ResponseEntity.ok(Map.of("id", sl.getId(), "submissionId", submissionId, "note", note));
    }

    @GetMapping("/progress")
    public Map<String, Object> progress(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        int total = submissionRepo.findByUserIdOrderByCreatedAtDesc(userId).size();
        int saved = savedLessonRepo.findByUserIdOrderByCreatedAtDesc(userId).size();
        return Map.of(
                "totalSubmissions", total,
                "savedLessons", saved,
                "completedLessons", total
        );
    }
}
