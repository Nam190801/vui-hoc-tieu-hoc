# Vui Học Tiểu Học (Lớp 1–5)

Ứng dụng học tập trắc nghiệm tươi sáng dành cho học sinh tiểu học (**Toán học, Tiếng Anh, Tiếng Việt, Tự nhiên & Khoa học, Tin học & Kỹ năng số**) và ứng dụng quản lý dành riêng cho **Giáo viên**, đồng bộ thời gian thực qua **Firebase Realtime Database**.

## Tải bộ cài đặt Windows (Installer)

Vào mục **Releases** trên GitHub để tải 2 file cài đặt:

- **`VuiHoc_HocSinh_Setup.exe`** — Cài đặt cho máy **Học sinh**
- **`VuiHoc_GiaoVien_Setup.exe`** — Cài đặt cho máy **Giáo viên**

Cả hai bộ cài đều:
- Cài đặt theo tài khoản người dùng (`%LOCALAPPDATA%\Programs\VuiHocTieuHoc\...`), **không cần quyền Admin**.
- Tự tạo lối tắt trên **Desktop** và **Start Menu**, gỡ cài đặt dễ dàng trong Windows *Apps & Features*.
- Lưu dữ liệu cấu hình/phiên đăng nhập riêng tại `%LOCALAPPDATA%\VuiHocTieuHoc\data` nên **cập nhật không làm mất tài khoản hay cài đặt**.

## Tự động cập nhật từ GitHub

Mỗi khi mở ứng dụng **Học sinh** hoặc **Giáo viên**:
1. Ứng dụng tự động kiểm tra bản mới nhất trên GitHub Releases.
2. Nếu có bản mới hơn, thanh thông báo **`🚀 Có phiên bản mới vX.Y.Z!`** sẽ xuất hiện ngay đầu màn hình.
3. Bấm **`Cập nhật ngay`** → ứng dụng tự tải bộ cài mới, cài đè an toàn và **tự mở lại phiên bản mới**.
4. Người dùng cũng có thể bấm **`Kiểm tra cập nhật`** ở chân trang bất cứ lúc nào.

## Phát hành bản cập nhật mới (dành cho nhà phát triển / giáo viên)

Yêu cầu máy phát triển đã cài Python 3.12 (`pywebview`, `pyinstaller`), Inno Setup 6, Git và GitHub CLI (`gh`).

Chỉ cần chạy **1 lệnh duy nhất**:

```powershell
python release_github.py 1.1.0 --notes "Mô tả nội dung cập nhật"
```

Script sẽ tự động:
1. Cập nhật số phiên bản trong `version.py`.
2. Build lại `VuiHoc_HocSinh.exe` và `VuiHoc_GiaoVien.exe`.
3. Đóng gói 2 file cài đặt `VuiHoc_HocSinh_Setup.exe` và `VuiHoc_GiaoVien_Setup.exe`.
4. Commit & đẩy mã nguồn lên GitHub, tạo **GitHub Release `v1.1.0`** và đính kèm cả 2 file cài đặt.
