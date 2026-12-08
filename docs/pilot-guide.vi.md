# Hướng dẫn cài đặt và sử dụng Thủy Đình Rối Số Vote Assist

Tiện ích Chrome / Microsoft Edge hỗ trợ theo dõi lịch và dẫn bước bình chọn **thủ công** cho dự án **Thủy Đình Rối Số** (mã `1012`) trên trang chính thức `https://sinhvienthehemoi.com/cuoc-thi-online/thuy-dinh-roi-so-1012.html`.

> **Trạng thái:** Đã hoàn tất kiểm thử tự động (unit tests, kiểm tra manifest/network, Playwright E2E) và đã kiểm thử thành công trọn luồng bình chọn thật trên Chrome. Sẵn sàng chia sẻ cho bạn bè cài đặt và sử dụng trên trình duyệt máy tính (Chrome / Edge).

---

## Nguyên tắc an toàn (Không phải bot tự động)

- **Không tự bấm bình chọn:** Tiện ích chỉ cuộn tới và tô viền xanh nút **BÌNH CHỌN** / **XÁC NHẬN BÌNH CHỌN**; bạn luôn là người bấm cuối cùng.
- **Không vượt CAPTCHA:** Khi khung xác minh Cloudflare Turnstile hiện ra, tiện ích chỉ nhắc *“Xác minh tại đây để tiếp tục.”*, không chạm vào iframe hay đọc token.
- **Không lưu mật khẩu / không đọc cookie:** Bạn đăng nhập trực tiếp trên website; tiện ích không xin quyền `cookies`, không gửi dữ liệu ra máy chủ ngoài.
- **Tự dừng an toàn:** Nếu mở sai trang, sai dự án hoặc giao diện website thay đổi bất thường, tiện ích sẽ dừng hướng dẫn để bạn thao tác thủ công.

---

## Cài đặt trên Chrome hoặc Edge (máy tính)

1. Chuẩn bị thư mục tiện ích:
   - Nếu nhận file nén `vote-assist-0.1.0-chrome-mv3.zip`: **giải nén** ra một thư mục cố định (ví dụ `Documents\vote-assist-0.1.0`) sao cho file `manifest.json` nằm trực tiếp bên trong thư mục đó.
   - Nếu nhận thư mục build `.output/chrome-mv3`: đặt ở vị trí cố định và giữ nguyên toàn bộ file/thư mục con bên trong.
2. Mở `chrome://extensions` (Chrome) hoặc `edge://extensions` (Microsoft Edge).
3. Bật **Developer mode / Chế độ dành cho nhà phát triển**.
4. Chọn **Load unpacked / Tải tiện ích đã giải nén** và chọn đúng thư mục vừa chuẩn bị (chứa `manifest.json`).
5. Kiểm tra tên **Thủy Đình Rối Số Vote Assist** (phiên bản `0.1.0`) và ghim biểu tượng tiện ích lên thanh công cụ để dễ theo dõi.

Quyền manifest chỉ gồm `storage`, `alarms`, `tabs` và phạm vi website `https://sinhvienthehemoi.com/*` (content script chỉ chạy đúng trên trang `thuy-dinh-roi-so-1012.html`). Không dùng trên điện thoại, Firefox, Safari hoặc cửa sổ ẩn danh.

---

## Quy trình bình chọn đầy đủ trên website

1. Bấm biểu tượng **Vote Assist** trên thanh công cụ -> bấm **Bật hỗ trợ bình chọn**.
2. Khi đến lượt (hoặc khi bạn bấm **Mở trang**), tiện ích mở hoặc chuyển tới đúng tab Thủy Đình Rối Số:
   - **Nếu chưa đăng nhập:** Hiện hướng dẫn *“Đăng nhập bằng giao diện của website để tiếp tục.”* — hãy đăng nhập bình thường trên website.
   - **Nếu đã bình chọn (`ĐÃ BÌNH CHỌN`):** Hiện thông báo chờ, không thao tác thêm.
   - **Bước 1 — Sẵn sàng bình chọn:** Tiện ích cuộn tới và tô viền nút **BÌNH CHỌN** của dự án `1012`. Bạn tự bấm **BÌNH CHỌN** để mở hộp thoại xác nhận của website.
   - **Bước 2 — Xác minh Turnstile (nếu có):** Hộp thoại xác nhận mở ra, nút **XÁC NHẬN BÌNH CHỌN** tạm khóa. Tiện ích nhắc *“Xác minh tại đây để tiếp tục.”* quanh ô Turnstile — bạn tự hoàn tất xác minh.
   - **Bước 3 — Xác nhận cuối cùng:** Sau khi Turnstile xong và nút **XÁC NHẬN BÌNH CHỌN** bật sáng, tiện ích tô viền nút này (*“Sẵn sàng bình chọn — bạn tự bấm XÁC NHẬN BÌNH CHỌN.”*). Bạn tự bấm để gửi lượt bình chọn.
   - **Bước 4 — Ghi nhận & hẹn lượt sau:** Tiện ích theo dõi trạng thái *ĐANG GỬI...* -> hộp thoại *“Bình chọn thành công”*, tự ghi nhận mốc thời gian cục bộ, đổi huy hiệu thành `✓` và hẹn nhắc lượt kế tiếp sau **24 giờ + 5 giây** (tối đa đến hạn **23:59 ngày 17/12/2026 giờ Việt Nam UTC+7**).
   - *(Dự phòng)* Nếu sau khi bạn bấm **XÁC NHẬN BÌNH CHỌN** quá 3 giây mà website không hiện hộp thoại kết quả rõ ràng (và cũng không báo lỗi), tiện ích sẽ hiện nút **“Trang đã báo bình chọn thành công”** để bạn tự xác nhận cục bộ sau khi nhìn thấy website báo thành công.

Ý nghĩa huy hiệu trên icon tiện ích:
- `✓`: Lượt gần nhất đã được ghi nhận thành công
- `24h`: Đang chờ đến lượt kế tiếp
- `!`: Đang tới lượt bình chọn
- `?`: Đang tạm dừng hoặc cần bạn thao tác (đăng nhập / CAPTCHA / kiểm tra thủ công)
- `×`: Cổng bình chọn đã đóng

---

## Cài đặt, xuất Diagnostics và gửi góp ý

Mở popup -> chọn **Cài đặt và diagnostics**:
- Bật/tắt **Tự mở trang khi đến lượt đã xác minh**.
- Bấm **Chuẩn bị xuất diagnostics** -> **Tải diagnostics JSON** để lưu file nhật ký cục bộ (`vote-assist-diagnostics.json`), hoặc **Xóa diagnostics** để xóa sạch.
- File diagnostics chỉ chứa dấu thời gian, mã chu kỳ, loại sự kiện và trạng thái trang — không chứa tên tài khoản, email, cookie hay token.

Khi gửi góp ý lỗi, hãy kèm: trình duyệt & hệ điều hành, bước đã làm, kết quả thực tế, ảnh chụp màn hình (che thông tin tài khoản cá nhân nếu có) và file `vote-assist-diagnostics.json` nếu tiện.

---

## Tạm dừng, cập nhật và gỡ bỏ

- **Tạm dừng:** Mở popup -> bấm **Tạm dừng** (mọi lịch tự mở và hướng dẫn trên trang sẽ dừng ngay).
- **Cập nhật bản mới:** Giải nén/thay nội dung vào đúng thư mục cũ, rồi bấm nút **Reload / Tải lại** trong `chrome://extensions` hoặc `edge://extensions` và tải lại tab dự án.
- **Gỡ bỏ:** Chọn **Remove / Xóa** trên trang quản lý tiện ích của trình duyệt. Không xóa thư mục khi tiện ích vẫn đang được bật.
