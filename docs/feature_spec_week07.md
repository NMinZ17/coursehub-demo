# Đặc tả tính năng Buổi 7: Lọc danh sách lớp học phần qua API (`GET /sections`)

## 1. Mục tiêu nghiệp vụ
Cho phép người dùng lọc danh sách lớp học phần ở phía Backend thông qua hai query parameter tùy chọn trên endpoint `GET /sections` hiện có:
- `available_only` (`bool`, mặc định `false`): khi `true`, chỉ trả về các lớp còn chỗ (`remaining > 0`).
- `course_code` (`str | None`, mặc định `None`): lọc theo mã học phần, không phân biệt chữ hoa/thường và bỏ khoảng trắng thừa ở đầu/cuối.

Khi không truyền tham số, API phải giữ nguyên hành vi, cấu trúc JSON và thứ tự hiển thị cũ để bảo toàn tương thích ngược với Frontend và bộ test Buổi 5–6.

## 2. Hợp đồng API (Request → Expected Response)

| Request | Kết quả mong đợi |
| :--- | :--- |
| `GET /sections` | Giữ nguyên danh sách, tên trường và thứ tự như trước; `HTTP 200`. |
| `GET /sections?available_only=true` | Chỉ gồm các lớp có `remaining > 0`; `HTTP 200`, có thể trả `[]`. |
| `GET /sections?course_code=INT2204` | Chỉ gồm lớp thuộc học phần `INT2204`; chấp nhận chữ thường/khoảng trắng (vd. ` int2204 `). |
| `GET /sections?course_code=INT2204&available_only=true` | Thỏa đồng thời cả 2 điều kiện; không đổi tên trường JSON trả về. |
| `GET /sections?course_code=INT9999` | Không có lớp phù hợp: trả `HTTP 200` và `[]`, **không** đổi thành `404`. |

## 3. Acceptance Criteria (AC1 – AC6)
- **AC1 – Không tham số:** Kết quả cũ và thứ tự hiển thị (`ORDER BY class_id`) được giữ nguyên.
- **AC2 – `available_only=true`:** Không còn lớp có `remaining = 0` hoặc âm.
- **AC3 – `course_code`:** Lọc đúng mã học phần, không phân biệt chữ hoa/thường và tự trim khoảng trắng đầu/cuối.
- **AC4 – Kết quả rỗng hợp lệ:** Trả `[]` kèm `HTTP 200`; không trả `404`.
- **AC5 – Bất biến nghiệp vụ & CSDL:** Không sửa bảng, view, dữ liệu seed, `POST /enrollments`, `DELETE /enrollments/{student_id}/{class_section_id}`, khóa `FOR UPDATE` hay mã `409 Conflict`.
- **AC6 – Kết nối React Client:** Khi tick checkbox *"Chỉ hiện lớp còn chỗ"*, trình duyệt gửi request HTTP kèm query parameter (`GET /api/sections?available_only=true` ở bản Docker) và hiển thị dữ liệu mới từ server thay vì chỉ lọc state cục bộ.

## 4. Ví dụ dữ liệu kiểm thử (Input → Expected Output)

Dữ liệu mẫu cho unit test độc lập (không kết nối PostgreSQL):
```text
INPUT:
  WEB-01 (course_code="INT2204", remaining=0)
  WEB-02 (course_code="INT2204", remaining=2)
  DM-01  (course_code="INT2205", remaining=1)

EXPECTED:
  1. Không tham số                                   -> [WEB-01, WEB-02, DM-01]
  2. available_only=true                             -> [WEB-02, DM-01]
  3. course_code=" int2204 "                         -> [WEB-01, WEB-02]
  4. course_code="INT2204" & available_only=true     -> [WEB-02]
  5. course_code="INT9999"                           -> [] (HTTP 200)
```

## 5. Ranh giới phạm vi & Lưu ý CSDL
- **Không** đổi route `/sections` thành `/api/sections` trong FastAPI (prefix `/api/` do Nginx reverse proxy xử lý).
- **Lưu ý CSDL:** Lọc bằng Python trong `backend/app/section_filters.py` giúp tách logic thuần để luyện đặc tả và unit test độc lập, **không** phải tối ưu truy vấn CSDL vì FastAPI vẫn đọc toàn bộ dòng từ `v_section_summary`. Với bảng lớn trong môi trường production, cần đẩy `WHERE` và phân trang (`LIMIT`/`OFFSET` hoặc keyset) xuống SQL với parameterized query (`:param`), tuyệt đối không nối trực tiếp chuỗi tham số vào SQL.
