package com.codeviz.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "analysis_reports")
public class AnalysisReport {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "submission_id", nullable = false, unique = true)
    private Submission submission;

    @Column(name = "compilation_success", nullable = false)
    private boolean compilationSuccess;

    @Column(name = "stdout_output", columnDefinition = "MEDIUMTEXT")
    private String stdoutOutput;

    @Column(name = "stderr_output", columnDefinition = "MEDIUMTEXT")
    private String stderrOutput;

    @Column(name = "exit_code")
    private Integer exitCode;

    @Column(name = "time_complexity", length = 40)
    private String timeComplexity;

    @Column(name = "space_complexity", length = 40)
    private String spaceComplexity;

    @Column(name = "issues_json", columnDefinition = "LONGTEXT")
    private String issuesJson;

    @Column(name = "trace_json", columnDefinition = "LONGTEXT")
    private String traceJson;

    @Column(name = "trace_source", nullable = false, length = 40)
    private String traceSource = "EXECUTION_SERVICE";

    @Column(name = "execution_time_ms")
    private Long executionTimeMs;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public Long getId() { return id; }
    public Submission getSubmission() { return submission; }
    public void setSubmission(Submission submission) { this.submission = submission; }
    public boolean isCompilationSuccess() { return compilationSuccess; }
    public void setCompilationSuccess(boolean compilationSuccess) { this.compilationSuccess = compilationSuccess; }
    public String getStdoutOutput() { return stdoutOutput; }
    public void setStdoutOutput(String stdoutOutput) { this.stdoutOutput = stdoutOutput; }
    public String getStderrOutput() { return stderrOutput; }
    public void setStderrOutput(String stderrOutput) { this.stderrOutput = stderrOutput; }
    public Integer getExitCode() { return exitCode; }
    public void setExitCode(Integer exitCode) { this.exitCode = exitCode; }
    public String getTimeComplexity() { return timeComplexity; }
    public void setTimeComplexity(String timeComplexity) { this.timeComplexity = timeComplexity; }
    public String getSpaceComplexity() { return spaceComplexity; }
    public void setSpaceComplexity(String spaceComplexity) { this.spaceComplexity = spaceComplexity; }
    public String getIssuesJson() { return issuesJson; }
    public void setIssuesJson(String issuesJson) { this.issuesJson = issuesJson; }
    public String getTraceJson() { return traceJson; }
    public void setTraceJson(String traceJson) { this.traceJson = traceJson; }
    public String getTraceSource() { return traceSource; }
    public void setTraceSource(String traceSource) { this.traceSource = traceSource; }
    public Long getExecutionTimeMs() { return executionTimeMs; }
    public void setExecutionTimeMs(Long executionTimeMs) { this.executionTimeMs = executionTimeMs; }
    public Instant getCreatedAt() { return createdAt; }
}
