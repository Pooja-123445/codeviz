package com.codeviz.repository;

import com.codeviz.entity.AnalysisReport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AnalysisReportRepository extends JpaRepository<AnalysisReport, Long> {
    Optional<AnalysisReport> findBySubmissionId(Long submissionId);
}
