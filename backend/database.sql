-- ================================================================
-- QuizMaster Pro — Full Database Schema
-- Roles: admin | teacher | student
-- Import: mysql -u root -p < backend/database.sql
-- ================================================================

CREATE DATABASE IF NOT EXISTS quizmaster_pro
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE quizmaster_pro;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS answers;
DROP TABLE IF EXISTS attempts;
DROP TABLE IF EXISTS options;
DROP TABLE IF EXISTS questions;
DROP TABLE IF EXISTS quizzes;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ── Users ────────────────────────────────────────────────────
CREATE TABLE users (
  id         INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  name       VARCHAR(100)    NOT NULL,
  email      VARCHAR(150)    NOT NULL,
  password   VARCHAR(255)    NOT NULL,
  role       ENUM('admin','teacher','student') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_email (email),
  INDEX idx_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Quizzes ──────────────────────────────────────────────────
CREATE TABLE quizzes (
  id          INT UNSIGNED    NOT NULL AUTO_INCREMENT,
  title       VARCHAR(255)    NOT NULL,
  description TEXT,
  time_limit  SMALLINT UNSIGNED NOT NULL DEFAULT 30 COMMENT 'minutes',
  is_active   TINYINT(1)      NOT NULL DEFAULT 1,
  created_by  INT UNSIGNED    NOT NULL,
  created_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_active (is_active),
  CONSTRAINT fk_quiz_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Questions ─────────────────────────────────────────────────
CREATE TABLE questions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quiz_id       INT UNSIGNED NOT NULL,
  question_text TEXT         NOT NULL,
  order_index   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_quiz (quiz_id),
  CONSTRAINT fk_q_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Options ───────────────────────────────────────────────────
CREATE TABLE options (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question_id INT UNSIGNED NOT NULL,
  option_text VARCHAR(500) NOT NULL,
  is_correct  TINYINT(1)   NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  INDEX idx_opt_q (question_id),
  CONSTRAINT fk_opt_q FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Attempts ──────────────────────────────────────────────────
CREATE TABLE attempts (
  id              INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id         INT UNSIGNED NOT NULL,
  quiz_id         INT UNSIGNED NOT NULL,
  score           DECIMAL(5,2) DEFAULT NULL,
  total_correct   SMALLINT UNSIGNED DEFAULT NULL,
  total_questions SMALLINT UNSIGNED DEFAULT NULL,
  started_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at    TIMESTAMP NULL DEFAULT NULL,
  expires_at      TIMESTAMP NOT NULL,
  is_completed    TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  INDEX idx_att_user (user_id),
  INDEX idx_att_quiz (quiz_id),
  CONSTRAINT fk_att_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_att_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Answers ───────────────────────────────────────────────────
CREATE TABLE answers (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  attempt_id         INT UNSIGNED NOT NULL,
  question_id        INT UNSIGNED NOT NULL,
  selected_option_id INT UNSIGNED NULL DEFAULT NULL,
  is_correct         TINYINT(1)   DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_att_q (attempt_id, question_id),
  INDEX idx_ans_att (attempt_id),
  CONSTRAINT fk_ans_att FOREIGN KEY (attempt_id)         REFERENCES attempts(id)  ON DELETE CASCADE,
  CONSTRAINT fk_ans_q   FOREIGN KEY (question_id)        REFERENCES questions(id) ON DELETE CASCADE,
  CONSTRAINT fk_ans_opt FOREIGN KEY (selected_option_id) REFERENCES options(id)   ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ================================================================
-- SEED DATA
-- All passwords = "Password@123"
-- ================================================================
INSERT INTO users (name, email, password, role) VALUES
('Super Admin',     'admin@quiz.com',   '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin'),
('Dr. Sarah Khan',  'teacher@quiz.com', '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'teacher'),
('Alex Student',    'student@quiz.com', '$2b$12$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'student');

-- Sample quiz by teacher
INSERT INTO quizzes (title, description, time_limit, created_by) VALUES
('JavaScript Fundamentals', 'Test your core JavaScript knowledge including variables, functions, and ES6 features.', 15, 2),
('Web Development Basics',  'HTML, CSS and fundamental web concepts for beginners.', 10, 2);

-- Q1 for quiz 1
INSERT INTO questions (quiz_id, question_text, order_index) VALUES
(1, 'What does "typeof null" return in JavaScript?', 0),
(1, 'Which keyword declares a block-scoped variable in ES6?', 1),
(1, 'What is the output of: console.log(0.1 + 0.2 === 0.3)?', 2),
(1, 'Which method converts a JSON string to a JavaScript object?', 3),
(2, 'What does HTML stand for?', 0),
(2, 'Which CSS property controls the text size?', 1),
(2, 'What is the correct HTML element for the largest heading?', 2);

INSERT INTO options (question_id, option_text, is_correct) VALUES
(1,'null',0),(1,'object',1),(1,'undefined',0),(1,'string',0),
(2,'var',0),(2,'let',1),(2,'def',0),(2,'static',0),
(3,'true',0),(3,'false',1),(3,'undefined',0),(3,'NaN',0),
(4,'JSON.parse()',1),(4,'JSON.stringify()',0),(4,'parseJSON()',0),(4,'toJSON()',0),
(5,'Hyper Text Markup Language',1),(5,'High Tech Modern Language',0),(5,'Hyperlink Text Mode Language',0),(5,'Home Tool Markup Language',0),
(6,'font-size',1),(6,'text-size',0),(6,'font-style',0),(6,'letter-spacing',0),
(7,'<h1>',1),(7,'<heading>',0),(7,'<head>',0),(7,'<h6>',0);
