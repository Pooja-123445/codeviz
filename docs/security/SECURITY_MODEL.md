# CodeViz Security Model

## Core Principles

1. **Zero Untrusted Execution in Backend Process:** Spring Boot never invokes `javac`, `java`, or `Runtime.exec()` on student code. All code runs inside the isolated `execution-service`.
2. **Container Hardening (`docker-compose.yml` & `execution-service/Dockerfile`):**
   - Runs as non-root user `codeviz`.
   - `read_only: true` root filesystem with size-capped `tmpfs` mounts (`/tmp`, `/work`).
   - `cap_drop: [ALL]` and `security_opt: [no-new-privileges:true]`.
   - CPU (`cpus: 1.0`), memory (`mem_limit: 512m`), process (`pids_limit: 128`), timeout (`3s`), and output caps (`16KB`).
3. **Authentication & Authorization:**
   - Passwords hashed exclusively with **BCrypt** (never stored plaintext).
   - Stateless **JWT** signed with HMAC-SHA256 from `JWT_SECRET` env var; delivered via `HttpOnly`, `SameSite=Lax` cookies (`Secure` flag configurable for HTTPS).
   - Every submission/report/lesson endpoint scopes queries by the authenticated user ID (`findByIdAndUserId`), preventing cross-user access.
4. **Input Validation & Safe Errors:**
   - Jakarta Bean Validation on Spring Boot DTOs and Pydantic validation on FastAPI requests.
   - `GlobalExceptionHandler` strips internal stack traces before returning JSON errors.
5. **Secrets Management:**
   - LLM API keys (`GEMINI_API_KEY`, `OPENAI_API_KEY`), DB credentials, and `JWT_SECRET` are loaded strictly from environment variables. None are exposed to frontend bundles.
6. **Remaining Production Hardening TODOs:**
   - Add per-IP/per-user rate limiting (e.g., Bucket4j / API gateway).
   - Configure outbound `network_mode: none` on ephemeral per-submission execution worker containers.
   - Wire SMTP email verification and rotating refresh tokens.
   - Enable HTTPS termination and `COOKIE_SECURE=true`.
