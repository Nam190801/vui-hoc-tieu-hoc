# Hướng dẫn kết nối Firebase cho Vui Học Tiểu Học

Ứng dụng **Học sinh** (`VuiHoc_HocSinh.exe`) và **Giáo viên** (`VuiHoc_GiaoVien.exe`) đã tích hợp sẵn đồng bộ qua **Firebase Realtime Database** (dùng cơ chế ghi theo từng bản ghi riêng lẻ, nên nhiều học sinh nộp bài cùng lúc không ghi đè điểm của nhau).

## Bước 1: Tạo Realtime Database trên Firebase (miễn phí)
1. Mở **https://console.firebase.google.com** và đăng nhập bằng tài khoản Google.
2. Bấm **Create a project / Add project** → đặt tên (ví dụ `vui-hoc-tieu-hoc`) → hoàn tất.
3. Ở menu bên trái, vào **Build → Realtime Database → Create Database**.
4. Chọn vùng máy chủ gần Việt Nam: **Singapore (`asia-southeast1`)**.
5. Chọn **Start in test mode** → bấm **Enable**.
6. Sao chép đường dẫn ở phía trên bảng dữ liệu, có dạng:
   ```text
   https://vui-hoc-tieu-hoc-default-rtdb.asia-southeast1.firebasedatabase.app
   ```

## Bước 2: Thiết lập Security Rules (khuyến nghị)
Trong tab **Rules** của Realtime Database, dùng cấu hình sau khi chạy thử nghiệm:
```json
{
  "rules": {
    "vuihoc": {
      ".read": true,
      ".write": true
    }
  }
}
```
> **Lưu ý bảo mật:** Chế độ mở `.read / .write = true` phù hợp để **chạy thử nghiệm / demo**. Khi triển khai chính thức cho nhiều trường/học sinh thật trên Internet, nên bật **Firebase Authentication** và siết Rules theo tài khoản giáo viên / mã lớp.

## Bước 3: Kết nối trên ứng dụng Giáo viên (`VuiHoc_GiaoVien.exe`)
1. Mở **`VuiHoc_GiaoVien.exe`**.
2. Bấm nút **⚪ Firebase** ở góc trên bên phải.
3. Dán **Firebase Realtime Database URL** và nhập **Mã phòng / Mã trường** (ví dụ: `truong-kim-dong`).
4. Bấm **🔥 Lưu & Kết nối** — chấm trạng thái đổi sang **🟢 Firebase**.
5. Bấm **⬆️ Đẩy toàn bộ lên Firebase** để đưa danh sách học sinh, bài giao & điểm mẫu lên đám mây lần đầu.

## Bước 4: Kết nối tự động cho máy Học sinh (`VuiHoc_HocSinh.exe`)
Có **2 cách**:
* **Cách nhanh nhất (không cần học sinh nhập URL):**
  1. Trong cửa sổ **Firebase** của app Giáo viên, bấm **💾 Xuất file cấu hình cho Học sinh** → tải về file `firebase_config.json`.
  2. Chép file `firebase_config.json` vào thư mục **`data/`** nằm cạnh file `VuiHoc_HocSinh.exe` trên máy học sinh.
  3. Khi mở `VuiHoc_HocSinh.exe`, máy học sinh **tự động kết nối 🟢 Firebase**!
* **Cách nhập tay:** Mở `VuiHoc_HocSinh.exe` → bấm **⚪ Firebase** → dán đúng **URL** và **Mã phòng** giống giáo viên → **Lưu & Kết nối**.

## Đồng bộ hoạt động như thế nào?
* **Khi cô giao bài / tạo bài bằng AI / gửi lời nhắn / thêm câu hỏi:** dữ liệu tự đẩy lên Firebase ngay lập tức.
* **Khi học sinh làm bài xong:** điểm số, số sao, huy hiệu và câu sai tự đẩy lên Firebase ngay (chỉ ghi riêng bản ghi của học sinh đó).
* **Tự động làm mới:** cả 2 ứng dụng tự tải dữ liệu mới mỗi **15 giây** khi đang kết nối Firebase (hoặc bấm nút **🔄 / 🔄 Làm mới dữ liệu** bất cứ lúc nào).
