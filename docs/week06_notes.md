# Buổi 6 - Docker, Testing, CI

## Môi trường
- OS: Windows
- Docker version: `29.9.3, build 5457199`
- Python / Node version: Python `3.14.8` (local `.venv`), `3.12` (Docker image & GitHub Actions CI) / Node `v26.13.0` (local), `22.12.0` (Docker build & CI)

## Kết quả local
- `pytest backend/tests -q`: `3 passed` (gồm kiểm tra `REQUIRED_PATHS`, `GET /sections` và `POST/DELETE /enrollments`)
- `npm test` (trong `frontend/`): `8/8 pass` (`tests/api.test.mjs`)
- `npm run build` (trong `frontend/`): Build thành công thư mục `dist/` với Vite `v7.1.7`
- `docker compose config`: `[Cập nhật sau khi khởi động Docker Desktop và chạy lệnh]`
- `docker compose up --build`: `[Cập nhật sau khi khởi động Docker Desktop và mở http://127.0.0.1:8080]`

## Một luồng tích hợp đã kiểm tra
- Request:
  - `POST http://127.0.0.1:8080/api/enrollments` với payload `{"student_id": "22000004", "class_section_id": "WEB-01"}`
  - `DELETE http://127.0.0.1:8080/api/enrollments/22000004/WEB-01`
- HTTP status: `[Cập nhật sau khi chạy qua Compose: kỳ vọng 201 Created khi đăng ký và 204 No Content khi hủy]`
- SQL xác nhận (chạy từ `database/13_week05_verify.sql`):
  - `v_section_summary`: kiểm tra `enrolled` và `remaining` của `WEB-01`
  - `enrollments`: kiểm tra bản ghi của sinh viên `22000004`
  - `enrollment_events`: kiểm tra bản ghi nhật ký `CREATED` và `CANCELLED` với `dataset = 'demo'`

## Debug / AI (kèm Bài tập 2 - Lỗi cấu hình có kiểm soát)
- **Bài 2 - Thử nghiệm lỗi cấu hình có kiểm soát (`DB_HOST=127.0.0.1` trong `backend/.env.docker`):**
  - *Cách tái hiện:* Tạm đổi `DB_HOST=127.0.0.1` trong `backend/.env.docker` rồi khởi động lại `docker compose up`.
  - *Triệu chứng & bằng chứng cần ghi nhận:* Trong container `backend`, `127.0.0.1:5432` trỏ tới chính loopback của container `backend` chứ không phải máy host đang chạy PostgreSQL. Khi gọi `/health` hoặc `/api/sections`, `docker compose logs backend` ghi nhận lỗi `OperationalError: connection to server at "127.0.0.1", port 5432 failed: Connection refused`, dẫn đến healthcheck `/health` trả `503 Service Unavailable` (hoặc `/api/sections` trả `500`).
  - *Cách khắc phục:* Đổi lại `DB_HOST=host.docker.internal` trong `backend/.env.docker` (kết hợp `extra_hosts: ["host.docker.internal:host-gateway"]` trong `compose.yaml`) để container Backend đi ra đúng PostgreSQL trên host mà không reset dữ liệu.
- **Nhật ký sử dụng AI (tối đa 3 trường hợp có kiểm chứng):**
  1. *Rà soát cấu hình CI & biến môi trường khi chạy contract test:*
     - Vấn đề: `backend/app/database.py` kiểm tra biến `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` ngay lúc import module, nên trên GitHub Actions (không có `backend/.env`) bước `pytest` sẽ ném `RuntimeError`.
     - Giải pháp đã dùng: Bổ sung `backend/.env.docker.example` (không chứa secret thật) và thêm bước `cp backend/.env.docker.example backend/.env` trước khi chạy `pytest` trong `.github/workflows/ci.yml`.
     - Cách xác minh: Chạy thử `python -m compileall backend` và `pytest backend/tests -q` với biến môi trường mẫu từ `.env.docker.example`.
  2. *Đồng bộ base image Backend và khôi phục unit test Frontend:*
     - Vấn đề: `backend/Dockerfile` để `python:3.15-slim` chưa đồng bộ với Python `3.12` trên CI; `frontend/` thiếu tệp `tests/api.test.mjs` làm `npm test` báo lỗi.
     - Giải pháp đã dùng: Đổi base image sang `python:3.12-slim` và bổ sung 8 unit test cho `src/api.js` bằng `node:test`.
     - Cách xác minh: Chạy trực tiếp `cd frontend && npm test && npm run build` đạt `8/8 pass`.

## Pull Request / CI
- PR: `[Điền link Pull Request từ nhánh week06-docker-ci -> main]`
- Reviewer: `[Điền tên thành viên review]`
- CI run: `[Điền link GitHub Actions run và trạng thái pass/fail; nếu thử Bài 1 làm đỏ CI thì ghi lại commit làm đỏ và commit khôi phục]`
