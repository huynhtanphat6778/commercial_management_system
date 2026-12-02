# Mộc Store — Flask/SQLite

Ứng dụng Flask độc lập bổ sung theo yêu cầu phân quyền ba vai trò, bán hàng, quản lý kho, nhân sự và báo cáo. Backend React/Express hiện hữu ở thư mục `backend/` vẫn giữ nguyên.

## Cấu trúc

```text
flask_app/
├── app.py                         # App factory, 4 blueprints, SQLite, nghiệp vụ
├── requirements.txt
├── .env.example
├── static/style.css
├── templates/
│   ├── auth/                       # Đăng nhập, đăng ký
│   ├── customer/                   # Cửa hàng, giỏ, checkout, hồ sơ, đơn, thông báo
│   ├── employee/                  # Đơn, kho, nghỉ phép, phiếu giao hàng
│   └── manager/                   # Dashboard, danh mục, sản phẩm, nhân sự, nhà cung cấp
└── instance/                      # SQLite và file upload được tạo khi chạy
```

Các bảng chính: `users`, `products`, `categories`, `cart_items`, `orders`, `order_items`, `payments`, `order_status_history`, `notifications`, `reviews`, `coupons`, `user_addresses`, `suppliers`, `stock_receipts`, `stock_adjustments`, `stock_movements`, `leave_requests`, `leave_balances`, `activity_logs`.

## Cài đặt và chạy

```powershell
cd flask_app
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
python app.py
```

Mở `http://127.0.0.1:5000`. SQLite, danh mục, sản phẩm và ba tài khoản mẫu được tạo tự động lần chạy đầu:

- Quản lý: `manager` / `Manager123!` (`manager@example.com`)
- Nhân viên: `employee` / `Employee123!` (`employee@example.com`)
- Khách hàng: `customer` / `Customer123!` (`customer@example.com`)

Đây là thông tin demo. Hãy đổi mật khẩu sau khi đăng nhập và đặt các biến mật khẩu cùng `SECRET_KEY` riêng trước khi dùng thật.

Đăng ký công khai luôn tạo vai trò `customer`. Quản lý tạo tài khoản nhân viên/quản lý tại mục **Tài khoản**. Nhân viên đăng nhập để xử lý đơn, tồn kho và nghỉ phép.

## Thành phần

- `app.py`: schema SQLite, xác thực, phân quyền, route và logic nghiệp vụ.
- `templates/`: giao diện tiếng Việt responsive, biểu mẫu POST có CSRF.
- `static/style.css`: phong cách giao diện cửa hàng và bảng điều khiển.
- `instance/store.sqlite3`: database được sinh tự động (không commit dữ liệu cá nhân).

Đặt thông tin ngân hàng, phí giao hàng, `SECRET_KEY` và mật khẩu demo trong `.env`. Upload giới hạn theo `MAX_UPLOAD_MB`; tên file được làm sạch và thay bằng tên ngẫu nhiên. Chỉ ảnh PNG/JPG/JPEG/WebP cho sản phẩm và PDF/ảnh cho biên lai, giấy nghỉ được chấp nhận. Thanh toán ngân hàng/ví chỉ mô phỏng; ứng dụng không thu thập thông tin thẻ.

Hệ thống kiểm tra tham số truy vấn qua SQLite, dùng Flask-WTF CSRF, transaction cho đặt hàng/duyệt kho và lưu snapshot giá nhập/bán cho báo cáo. Cần cài Python 3.10+ để chạy Flask; giao diện dashboard tải Chart.js từ CDN.
