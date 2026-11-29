# Buổi 6 - Docker, Testing, CI

## Môi trường
- OS: Windows
- Docker version: `29.9.3, build 5457199`
- Python / Node version: Python `3.14.8` (local `.venv`), `3.12` (Docker image & GitHub Actions CI) / Node `v26.13.0` (local), `22.12.0` (Docker build & CI)

## Kết quả local
- `pytest backend/tests -q`: `3 passed` (gồm kiểm tra `REQUIRED_PATHS`, `GET /sections` và `POST/DELETE /enrollments`)
- `npm test` (trong `frontend/`): `8/8 pass` (`tests/api.test.mjs`)
- `npm run build` (trong `frontend/`): Build thành công thư mục `dist/` với Vite `v7.1.7`
- `docker compose config`: Đã xác nhận hợp lệ qua job `docker` trên GitHub Actions (cần bật Docker Desktop khi chạy thêm ở máy cá nhân)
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
- **Debug lỗi CI thực tế (`ModuleNotFoundError: No module named 'backend'`):**
  - *Lỗi gặp phải:* Khi chạy `pytest backend/tests -q` trực tiếp trên Ubuntu runner (CI Run #1 - `fbf9b9c`), step `Test backend contract` báo `ModuleNotFoundError: No module named 'backend'`.
  - *Bằng chứng đã xem:* Tái hiện bằng `.venv\Scripts\pytest.exe backend/tests -q` ở local (khác với `python -m pytest` vốn tự thêm thư mục hiện tại vào `sys.path`). Do `backend/__init__.py` tồn tại nhưng `backend/tests/__init__.py` chưa có, `pytest` chỉ thêm `backend/tests` vào `sys.path` thay vì thư mục gốc repository.
  - *Cách khắc phục:* Thêm `backend/tests/__init__.py` để `pytest` nhận diện trọn vẹn cấu trúc package từ thư mục gốc; kiểm tra lại `pytest backend/tests -q` đạt `3 passed`.
- **Bài 2 - Thử nghiệm lỗi cấu hình có kiểm soát (`DB_HOST=127.0.0.1` trong `backend/.env.docker`):**
  - *Cách tái hiện:* Tạm đổi `DB_HOST=127.0.0.1` trong `backend/.env.docker` rồi khởi động lại `docker compose up`.
  - *Triệu chứng & bằng chứng:* Trong container `backend`, `127.0.0.1:5432` trỏ tới chính loopback của container `backend` chứ không phải máy host đang chạy PostgreSQL. Khi gọi `/health` hoặc `/api/sections`, `docker compose logs backend` ghi nhận `OperationalError: connection to server at "127.0.0.1", port 5432 failed: Connection refused`, dẫn đến healthcheck `/health` trả `503 Service Unavailable`.
  - *Cách khắc phục:* Đổi lại `DB_HOST=host.docker.internal` trong `backend/.env.docker` (kết hợp `extra_hosts: ["host.docker.internal:host-gateway"]` trong `compose.yaml`) để container Backend đi ra đúng PostgreSQL trên host mà không reset dữ liệu.
- **Nhật ký sử dụng AI (3 trường hợp có kiểm chứng):**
  1. *Chuẩn bị biến môi trường mẫu cho contract test trên CI:* Thêm `backend/.env.docker.example` và bước `cp backend/.env.docker.example backend/.env` trước `pytest` trong `.github/workflows/ci.yml` vì `backend/app/database.py` kiểm tra biến `DB_*` ngay lúc import. Đã xác minh trên GitHub Actions job `backend`.
  2. *Khắc phục `ModuleNotFoundError` khi gọi `pytest backend/tests -q`:* Phân tích log job `backend` trên GitHub Actions, tái hiện bằng `pytest.exe` local, bổ sung `backend/tests/__init__.py` và xác minh lại trên CI Run #5.
  3. *Đồng bộ base image Backend và khôi phục unit test Frontend:* Đổi `backend/Dockerfile` về `python:3.12-slim` và bổ sung 8 test case trong `frontend/tests/api.test.mjs`; xác minh cả `npm test`, `npm run build` và `docker compose build` đều xanh trên CI Run #5.

## Pull Request / CI
- PR: Mở từ `week06-docker-ci` -> `main` tại `https://github.com/NMinZ17/coursehub-demo/compare/main...week06-docker-ci?expand=1` *(điền URL PR cụ thể sau khi bấm Create pull request)*
- Reviewer: `[Điền tên thành viên review]`
- CI run:
  - **Bài 1 - Lần chạy cố tình làm đỏ contract test (`GET /sections` đổi `"get"` -> `"put"`):** Commit `6596505` — Run #4 **FAIL** đúng ở step `Test backend contract` (job `docker` tự động `skipped`): https://github.com/NMinZ17/coursehub-demo/actions/runs/46212934905
  - **Bài 1 - Lần chạy sau khi khôi phục `"get"`:** Commit `c0a813b` — Run #5 **PASS** xanh toàn bộ 3/3 job (`backend`, `frontend`, `docker`): https://github.com/NMinZ17/coursehub-demo/actions/runs/46213112000
