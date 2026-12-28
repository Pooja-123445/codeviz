-- ==============================================================================
-- CodeViz MySQL Schema Migration 001: Initial Relational Database Design
-- Engine: InnoDB, Charset: utf8mb4 (required for Tamil Unicode support)
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS codeviz
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE codeviz;

-- 1. Users
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(30) NOT NULL DEFAULT 'STUDENT',
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. User Preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  preferred_language VARCHAR(10) NOT NULL DEFAULT 'en',
  animation_speed DECIMAL(3,2) NOT NULL DEFAULT 1.00,
  show_variables_default TINYINT(1) NOT NULL DEFAULT 1,
  show_explanation_default TINYINT(1) NOT NULL DEFAULT 1,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_user_prefs_user (user_id),
  CONSTRAINT fk_user_prefs_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Password Reset Tokens
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reset_token_hash (token_hash),
  CONSTRAINT fk_reset_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Programming Questions
CREATE TABLE IF NOT EXISTS questions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  slug VARCHAR(120) NOT NULL,
  title VARCHAR(200) NOT NULL,
  title_ta VARCHAR(300) NULL,
  description TEXT NOT NULL,
  description_ta TEXT NULL,
  topic VARCHAR(60) NOT NULL,
  difficulty VARCHAR(20) NOT NULL DEFAULT 'BEGINNER',
  starter_code TEXT NOT NULL,
  expected_signature VARCHAR(200) NULL,
  is_sample TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_questions_slug (slug),
  KEY idx_questions_topic (topic)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Test Cases
CREATE TABLE IF NOT EXISTS test_cases (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id BIGINT UNSIGNED NOT NULL,
  label VARCHAR(100) NOT NULL,
  case_type VARCHAR(30) NOT NULL DEFAULT 'NORMAL',
  input_data TEXT NOT NULL,
  expected_output TEXT NOT NULL,
  is_hidden TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_test_cases_question (question_id),
  CONSTRAINT fk_test_cases_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Submissions
CREATE TABLE IF NOT EXISTS submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  question_id BIGINT UNSIGNED NULL,
  question_text TEXT NULL,
  language VARCHAR(20) NOT NULL DEFAULT 'java',
  source_code LONGTEXT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'PENDING',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_submissions_user_created (user_id, created_at DESC),
  CONSTRAINT fk_submissions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_submissions_question FOREIGN KEY (question_id) REFERENCES questions (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Analysis Reports
CREATE TABLE IF NOT EXISTS analysis_reports (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id BIGINT UNSIGNED NOT NULL,
  compilation_success TINYINT(1) NOT NULL DEFAULT 0,
  stdout_output MEDIUMTEXT NULL,
  stderr_output MEDIUMTEXT NULL,
  exit_code INT NULL,
  time_complexity VARCHAR(40) NULL,
  space_complexity VARCHAR(40) NULL,
  summary_en TEXT NULL,
  summary_ta TEXT NULL,
  issues_json LONGTEXT NULL,
  trace_source VARCHAR(40) NOT NULL DEFAULT 'EXECUTION_ENGINE',
  ai_mode VARCHAR(40) NOT NULL DEFAULT 'NONE',
  execution_time_ms BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_analysis_submission (submission_id),
  CONSTRAINT fk_analysis_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Test Results
CREATE TABLE IF NOT EXISTS test_results (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id BIGINT UNSIGNED NOT NULL,
  test_case_id BIGINT UNSIGNED NULL,
  label VARCHAR(100) NOT NULL,
  case_type VARCHAR(30) NOT NULL DEFAULT 'NORMAL',
  input_data TEXT NULL,
  expected_output TEXT NULL,
  actual_output TEXT NULL,
  passed TINYINT(1) NOT NULL DEFAULT 0,
  error_message TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_test_results_submission (submission_id),
  CONSTRAINT fk_test_results_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE,
  CONSTRAINT fk_test_results_case FOREIGN KEY (test_case_id) REFERENCES test_cases (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Execution Steps
CREATE TABLE IF NOT EXISTS execution_steps (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id BIGINT UNSIGNED NOT NULL,
  step_number INT NOT NULL,
  line_number INT NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  expression_text VARCHAR(500) NULL,
  evaluated_result VARCHAR(255) NULL,
  pointer_name VARCHAR(60) NULL,
  pointer_index INT NULL,
  target_name VARCHAR(60) NULL,
  description_en TEXT NULL,
  description_ta TEXT NULL,
  teacher_emotion VARCHAR(30) NOT NULL DEFAULT 'explaining',
  visual_payload_json LONGTEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_exec_step (submission_id, step_number),
  KEY idx_exec_steps_submission (submission_id),
  CONSTRAINT fk_exec_steps_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Execution Variables
CREATE TABLE IF NOT EXISTS execution_variables (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  execution_step_id BIGINT UNSIGNED NOT NULL,
  var_name VARCHAR(80) NOT NULL,
  var_type VARCHAR(50) NOT NULL,
  var_value_json TEXT NOT NULL,
  changed TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  KEY idx_exec_vars_step (execution_step_id),
  CONSTRAINT fk_exec_vars_step FOREIGN KEY (execution_step_id) REFERENCES execution_steps (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Lessons
CREATE TABLE IF NOT EXISTS lessons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  submission_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(200) NOT NULL,
  topic VARCHAR(60) NOT NULL DEFAULT 'General',
  total_steps INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_lessons_submission (submission_id),
  CONSTRAINT fk_lessons_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Learning Progress
CREATE TABLE IF NOT EXISTS learning_progress (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  lesson_id BIGINT UNSIGNED NOT NULL,
  last_step_number INT NOT NULL DEFAULT 0,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  completed_at TIMESTAMP NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_learning_user_lesson (user_id, lesson_id),
  CONSTRAINT fk_learning_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_learning_lesson FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Saved Lessons
CREATE TABLE IF NOT EXISTS saved_lessons (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  submission_id BIGINT UNSIGNED NOT NULL,
  note TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_saved_user_submission (user_id, submission_id),
  CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_saved_submission FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Doubt Conversations
CREATE TABLE IF NOT EXISTS doubt_conversations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id BIGINT UNSIGNED NOT NULL,
  submission_id BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_doubt_conv_user_sub (user_id, submission_id),
  CONSTRAINT fk_doubt_conv_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_doubt_conv_sub FOREIGN KEY (submission_id) REFERENCES submissions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Doubt Messages
CREATE TABLE IF NOT EXISTS doubt_messages (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  conversation_id BIGINT UNSIGNED NOT NULL,
  sender VARCHAR(20) NOT NULL,
  line_number INT NULL,
  step_number INT NULL,
  language VARCHAR(10) NOT NULL DEFAULT 'en',
  message_text TEXT NOT NULL,
  structured_response_json LONGTEXT NULL,
  ai_source VARCHAR(40) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_doubt_msg_conv (conversation_id, created_at),
  CONSTRAINT fk_doubt_msg_conv FOREIGN KEY (conversation_id) REFERENCES doubt_conversations (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
