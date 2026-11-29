# CourseHub Week 07 - Release Candidate

## Spec / Implementation
- **Branch / PR / reviewer / commit:**
  - Branch: `week07-release-candidate` (tạo từ bản hoàn chỉnh Buổi 6)
  - PR: Mở từ `week07-release-candidate` -> `main` tại `https://github.com/NMinZ17/coursehub-demo/compare/main...week07-release-candidate?expand=1`
  - Reviewer: `[Điền tên thành viên review]`
- **Feature & Acceptance Criteria (`docs/feature_spec_week07.md`):**
  - **AC1 (Không tham số giữ nguyên kết quả & thứ tự):** PASS (`GET /sections` → `HTTP 200`, `['DM-01', 'PY-01', 'RACE-01', 'WEB-01', 'WEB-02']`)
  - **AC2 (`available_only=true` loại lớp `remaining <= 0`):** PASS (`GET /sections?available_only=true` → `HTTP 200`, `[('PY-01', 1), ('RACE-01', 1), ('WEB-02', 2)]`, loại `DM-01` và `WEB-01`)
  - **AC3 (`course_code` không phân biệt hoa/thường, trim khoảng trắng):** PASS (`GET /sections?course_code=int2204` → `['RACE-01', 'WEB-01', 'WEB-02']`; kết hợp `INT2204&available_only=true` → `['RACE-01', 'WEB-02']`)
  - **AC4 (Không có lớp khớp trả `[]` và `HTTP 200`, không trả `404`):** PASS (`GET /sections?course_code=INT9999` → `HTTP 200`, `[]`)
  - **AC5 (Không đổi schema, dữ liệu, `POST/DELETE`, `FOR UPDATE`, `409`):** PASS (kiểm chứng bằng regression thực tế + `test_openapi_contract.py`)
  - **AC6 (Checkbox React gửi query parameter tới API thay vì chỉ lọc client):** PASS về mã nguồn trong `frontend/src/App.jsx` (`URLSearchParams` + dependency `[studentId, refresh, onlyAvailable, selectedCourseCode]`, bỏ lọc local `matchAvailable`/`matchCourse`)
- **Diff quan trọng và cách tự kiểm chứng:**
  - `backend/app/section_filters.py`: Hàm lọc thuần Python `filter_sections` độc lập DB, kiểm chứng bằng 6 unit test.
  - `backend/app/main.py`: Chỉ sửa đúng route `GET /sections` để nhận thêm `course_code: str | None = None` và trả qua `filter_sections(...)`; giữ nguyên `POST`/`DELETE` và `FOR UPDATE`.
  - `frontend/src/App.jsx`: Chuyển lọc `available_only` và `course_code` từ state cục bộ sang query parameter gửi lên API.

## Testing
- **`pytest backend/tests -q`:** **`9 passed`** (3 OpenAPI contract tests Buổi 6 + 6 unit tests mới trong `test_section_filters.py`).
- **Bài tập 2 (cố tình đổi `> 0` thành `>= 0` trong `section_filters.py` rồi khôi phục):**
  - *Dự đoán:* Các test kiểm tra `available_only=True` sẽ đỏ vì lớp hết chỗ `WEB-01` (`remaining=0`) không bị loại bỏ.
  - *Kết quả chạy thực tế:* `2 failed, 4 passed in 0.11s` — đúng 2 test đỏ là `test_available_only_excludes_full_sections` (`['WEB-01', 'WEB-02', 'DM-01'] != ['WEB-02', 'DM-01']`) và `test_combined_filters` (`['WEB-01', 'WEB-02'] != ['WEB-02']`).
  - *Khôi phục:* Đổi lại `> 0`, chạy lại `pytest backend/tests -q` đạt `9 passed`.
- **`npm test` / `npm run build` (trong `frontend/`):** `8/8 pass` (`tests/api.test.mjs`); `vite build` tạo `dist/` thành công.
- **Docker Compose build & smoke script:**
  - `docker compose config` & `docker compose build`: Xác nhận qua job `docker` trên GitHub Actions CI.
  - `python scripts/smoke_release.py` (cổng `8080` qua Nginx): Chạy lại khi khởi động Docker Desktop trên máy (`docker compose up --build` → `python scripts/smoke_release.py`).
- **Regression HTTP `200/201/204/404/409` và đối chiếu SQL thực tế trên PostgreSQL `coursehub`:**
  - `GET /health` → `HTTP 200` (`{"status": "ok", "database": "connected"}`)
  - `GET /sections` → `HTTP 200` (`5` lớp theo thứ tự `DM-01, PY-01, RACE-01, WEB-01, WEB-02`)
  - `GET /sections?available_only=true` → `HTTP 200` (`3` lớp còn chỗ: `PY-01`, `RACE-01`, `WEB-02`)
  - `GET /sections?course_code=int2204` → `HTTP 200` (`RACE-01`, `WEB-01`, `WEB-02`)
  - `GET /sections?course_code=INT2204&available_only=true` → `HTTP 200` (`RACE-01`, `WEB-02`)
  - `GET /sections?course_code=INT9999` → `HTTP 200` (`[]`)
  - `POST /enrollments` (`{"student_id": "22000004", "class_section_id": "WEB-02"}`) → `HTTP 201 Created`; SQL `v_section_summary` cập nhật `WEB-02` (`enrolled=1, remaining=1`), `enrollment_events` ghi `id=200022, event_type='CREATED'`.
  - `DELETE /enrollments/22000004/WEB-02` → `HTTP 204 No Content` (không body JSON); SQL `v_section_summary` hoàn trả `WEB-02` (`enrolled=0, remaining=2`), `enrollment_events` ghi `id=200023, event_type='CANCELLED'`.
  - `POST /enrollments` (`{"student_id": "99999999", "class_section_id": "WEB-02"}`) → `HTTP 404 Not Found` (`Khong tim thay sinh vien`).
  - `POST /enrollments` (`{"student_id": "22000004", "class_section_id": "DM-01"}`) → `HTTP 409 Conflict` (`Lop hoc phan da het cho`).

## AI / Security
- **1 đề xuất AI đã sử dụng và test xác minh:**
  - Tách logic lọc `GET /sections` thành hàm thuần Python `filter_sections` trong `backend/app/section_filters.py` để viết 6 unit test độc lập không cần PostgreSQL/Docker, đồng thời nối `URLSearchParams` trong `frontend/src/App.jsx`. Đã xác minh bằng `pytest backend/tests -v` (`9 passed`), thử nghiệm lỗi biên `>= 0` (Bài 2), regression trực tiếp trên FastAPI + PostgreSQL và `npm test` + `npm run build`.
- **1 đề xuất AI đã từ chối và vì sao:**
  - Từ chối việc đổi `GET /sections` thành `/api/sections` trong FastAPI hoặc nối chuỗi trực tiếp `course_code` bằng f-string vào SQL: (1) prefix `/api/` thuộc tầng Nginx reverse proxy, đổi ở FastAPI sẽ phá vỡ hợp đồng OpenAPI và test cũ; (2) nối chuỗi tham số vào SQL gây lỗ hổng SQL Injection (nếu lọc ở DB bắt buộc dùng parameterized query `:course_code`).
- **Đánh giá bảo mật demo (Mục X):**
  - *Demo có auth chưa?* **Chưa** — ô nhập mã sinh viên 8 chữ số chỉ để chọn dữ liệu demo, không phải xác thực/phân quyền; ẩn nút trên React hay CORS không chặn được client HTTP gọi trực tiếp `POST`/`DELETE`.
  - *Read-only?* Chưa bật `DEMO_READ_ONLY=1` vì đang chạy local phục vụ kiểm thử `POST`/`DELETE`. Nếu public demo điểm cộng bắt buộc phải thêm middleware chặn ghi ở Backend (`403`) và rà soát toàn bộ `GET`.
  - *Dữ liệu có phải giả không?* Có — chỉ dùng dữ liệu mẫu thực hành (`22000001`–`22000004`), không có dữ liệu sinh viên thật.

## Release / Demo
- **URL local:** `http://127.0.0.1:8080` (Frontend qua Nginx reverse proxy `/api/*` → `backend:8000`) và `http://127.0.0.1:8000/docs` (FastAPI Swagger).
- **Public URL (nếu có):** Không triển khai Internet trong phạm vi bắt buộc.
- **Known issues / giới hạn / lệnh dựng lại:**
  - Bộ lọc hiện thực hiện ở tầng ứng dụng Python (chưa đẩy `WHERE`/`LIMIT` xuống SQL); phù hợp tập dữ liệu nhỏ của môn học nhưng cần chuyển sang SQL parameterized query + phân trang với bảng lớn.
  - PostgreSQL vẫn nằm trên máy host (`host.docker.internal:5432`); cần tạo local `backend/.env.docker` từ `backend/.env.docker.example` (không commit secret).
  - Lệnh dựng lại: `docker compose up --build` và kiểm tra bằng `python scripts/smoke_release.py`.

---

## Release Notes (`v0.7.0-rc1`)
```markdown
# CourseHub v0.7.0-rc1

## New
- Optional query filtering (`available_only`, `course_code`) for `GET /sections` via `backend/app/section_filters.py`.
- React filters in `frontend/src/App.jsx` now send query parameters to the API instead of filtering locally.
- Added read-only smoke test script `scripts/smoke_release.py`.

## Verified
- Backend unit & contract tests: 9 passed (`pytest backend/tests -q`).
- Frontend test & build: 8/8 pass (`npm test`), production bundle built (`npm run build`).
- Regression HTTP 200/201/204/404/409 + PostgreSQL SQL (`v_section_summary`, `enrollment_events`): PASS.
- Docker Compose config & image build: verified via GitHub Actions CI.

## Limitations
- PostgreSQL for classroom demo remains on host in local mode.
- No authentication/authorization: do not publish real student data to the Internet.
- Application-level filtering in Python is not a SQL query optimization for large tables.
```
