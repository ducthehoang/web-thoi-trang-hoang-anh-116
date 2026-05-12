# 📦 HƯỚNG DẪN BACKUP VÀ GỬI PROJECT CHO BẠN

## 🎯 Mục đích
Backup toàn bộ project để gửi cho bạn, đảm bảo tất cả các file liên quan đến tính năng Shipper đều được bao gồm.

---

## ✅ CÁC FILE QUAN TRỌNG CẦN KIỂM TRA

### 📁 File mới thêm (Shipper):
- ✅ `Controllers/ShipperController.cs`
- ✅ `Views/Shipper/Index.cshtml`
- ✅ `Scripts/shipper.js`
- ✅ `AddShipperAndOrderStatus.sql`
- ✅ `CreateShipperAreasTable.sql`

### 📁 File đã cập nhật:
- ✅ `Controllers/AdminController.cs`
- ✅ `Controllers/HomeController.cs`
- ✅ `Views/Admin/Admin.cshtml`
- ✅ `Scripts/admin.js`
- ✅ `Areas/UserRepository/Data/UserRepository.cs`
- ✅ `Views/Home/Checkout.cshtml`
- ✅ `Content/admin.css`

---

## 🚀 CÁCH BACKUP (3 PHƯƠNG ÁN)

### **PHƯƠNG ÁN 1: Sử dụng Script PowerShell (KHUYẾN NGHỊ) ⭐**

1. **Mở PowerShell** (Run as Administrator nếu cần)
2. **Chạy lệnh:**
   ```powershell
   cd E:\new_thoitrang\trang_chu_nha\trang_chu_nha
   .\BACKUP_PROJECT.ps1
   ```
3. Script sẽ tự động:
   - Tạo folder backup với tên có timestamp
   - Copy tất cả các file và folder quan trọng
   - Kiểm tra các file shipper có tồn tại không
   - Mở folder backup sau khi hoàn tất

4. **Nén folder backup thành ZIP** và gửi cho bạn

---

### **PHƯƠNG ÁN 2: Copy thủ công**

1. **Tạo folder mới:** `trang_chu_nha_backup`

2. **Copy các folder sau:**
   ```
   ✓ Controllers/          (tất cả file .cs)
   ✓ Views/                (tất cả folder và file .cshtml)
   ✓ Scripts/              (tất cả file .js)
   ✓ Content/              (tất cả file .css và ảnh)
   ✓ Areas/                (toàn bộ folder UserRepository)
   ✓ App_Start/            (tất cả file .cs)
   ✓ Utils/                (tất cả file .cs)
   ✓ Models/               (nếu có)
   ```

3. **Copy các file sau:**
   ```
   ✓ Web.config
   ✓ Web.Debug.config
   ✓ Web.Release.config
   ✓ Global.asax
   ✓ Global.asax.cs
   ✓ trang_chu_nha.csproj
   ✓ trang_chu_nha.csproj.user
   ✓ packages.config
   ✓ trang_chu_nha.sln
   ```

4. **Copy các file SQL:**
   ```
   ✓ AddIsActiveColumn.sql
   ✓ AddShipperAndOrderStatus.sql
   ✓ CreateShipperAreasTable.sql
   ```

5. **Nén folder backup thành ZIP** và gửi cho bạn

---

### **PHƯƠNG ÁN 3: Copy toàn bộ folder (Đơn giản nhất)**

1. **Đóng Visual Studio** (nếu đang mở)

2. **Copy toàn bộ folder:**
   ```
   E:\new_thoitrang\trang_chu_nha
   ```

3. **Dán vào vị trí khác** (ví dụ: Desktop hoặc USB)

4. **Xóa các folder không cần thiết** (nếu muốn giảm dung lượng):
   - `bin/` (có thể build lại)
   - `obj/` (có thể build lại)
   - `packages/` (có thể restore lại bằng NuGet)

5. **Nén thành ZIP** và gửi cho bạn

---

## ✅ KIỂM TRA SAU KHI BACKUP

Sau khi backup, **KIỂM TRA** các file sau có tồn tại không:

```
✓ trang_chu_nha_backup/Controllers/ShipperController.cs
✓ trang_chu_nha_backup/Views/Shipper/Index.cshtml
✓ trang_chu_nha_backup/Scripts/shipper.js
✓ trang_chu_nha_backup/AddShipperAndOrderStatus.sql
✓ trang_chu_nha_backup/CreateShipperAreasTable.sql
```

---

## 📋 CHECKLIST TRƯỚC KHI GỬI

- [ ] Đã copy folder `Views/Shipper/`
- [ ] Đã copy file `ShipperController.cs`
- [ ] Đã copy file `shipper.js`
- [ ] Đã copy các file SQL
- [ ] Đã kiểm tra tất cả file quan trọng
- [ ] Đã nén thành file ZIP
- [ ] Đã test giải nén file ZIP (để đảm bảo không bị lỗi)

---

## ⚠️ LƯU Ý QUAN TRỌNG

1. **Bạn nhận file cần chạy các script SQL trước:**
   - `AddIsActiveColumn.sql` (nếu chưa chạy)
   - `AddShipperAndOrderStatus.sql` (BẮT BUỘC)
   - `CreateShipperAreasTable.sql` (nếu bảng chưa có)

2. **Restore NuGet packages:**
   - Mở project trong Visual Studio
   - Right-click vào Solution → Restore NuGet Packages

3. **Build lại project:**
   - Build → Rebuild Solution

---

## 📞 NẾU GẶP VẤN ĐỀ

Nếu script PowerShell không chạy được:
- Kiểm tra Execution Policy: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`
- Hoặc sử dụng Phương án 2 hoặc 3

---

**Chúc bạn backup thành công! 🎉**

