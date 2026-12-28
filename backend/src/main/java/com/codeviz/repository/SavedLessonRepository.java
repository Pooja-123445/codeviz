package com.codeviz.repository;

import com.codeviz.entity.SavedLesson;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SavedLessonRepository extends JpaRepository<SavedLesson, Long> {
    List<SavedLesson> findByUserIdOrderByCreatedAtDesc(Long userId);
    Optional<SavedLesson> findByUserIdAndSubmissionId(Long userId, Long submissionId);
}
