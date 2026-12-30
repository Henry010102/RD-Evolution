# R&D Evolution Portal (PDM & 3D Viewer System)

Hệ thống quản lý vòng đời thiết kế R&D (Product Data Management - PDM), kiểm soát phiên bản tài liệu 3D, danh mục vật tư (BOM), bản vẽ kỹ thuật số và giao việc kỹ thuật số cho các dự án cơ khí/tự động hóa.

---

## 🚀 Tính năng nổi bật

1. **Trình xem 3D CAD Web Viewer & Quản trị PDM**:
   - **Split-Layout thông minh**: Cột trái quản lý cấu trúc cụm lắp ráp 3D (Assemblies) và bảng điều khiển Admin/Manager; Cột giữa hiển thị mô hình 3D tương tác (`@react-three/fiber`, OrbitControls, ánh sáng, đổ bóng); Cột phải quản lý danh mục vật tư (BOM) và tài liệu đính kèm (bản vẽ PDF chế tạo).
   - **Quản trị hiển thị thời gian thực**: Bật/tắt hiển thị (`isVisible`), điều chỉnh tỷ lệ phóng to (`defaultScale`), thay đổi màu nền Viewport (`backgroundColor`).
   - **Tài liệu & Bản vẽ**: Đính kèm bản vẽ PDF, xuất file STEP/GLB, tải xuống với Presigned URL bảo mật.

2. **Phân quyền RBAC chặt chẽ**:
   - **ADMIN & MANAGER**: Toàn quyền quản trị (Thêm/Sửa/Xóa mô hình 3D, thêm tài liệu đính kèm, ban hành tài liệu).
   - **ENGINEER**: Tải lên bản vẽ, cập nhật thiết kế 3D, xem và tương tác.
   - **VIEWER**: Chỉ xem mô hình 3D, bật/tắt hiển thị, tải xuống các tài liệu đã được ban hành (`RELEASED`).

3. **Kiến trúc & Công nghệ**:
   - **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, Three.js / @react-three/fiber / @react-three/drei, Lucide Icons.
   - **Backend**: Next.js API Routes, Prisma ORM, PostgreSQL.
   - **Storage**: MinIO / S3 Object Storage (Presigned Upload & Download URLs).
   - **Containerization**: Docker & Docker Compose (hỗ trợ Alpine Linux OpenSSL 3.0.x).

---

## 🛠 Hướng dẫn Cài đặt & Chạy ứng dụng

### 1. Yêu cầu hệ thống
- Node.js 18+ / 20+
- Docker & Docker Compose (nếu chạy qua container)

### 2. Cấu hình môi trường (.env)
Tạo file `.env` tại thư mục gốc:
```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/rd_evolution?schema=public"
JWT_SECRET="rd_evolution_super_secret_key_2026"
S3_ENDPOINT="http://localhost:9000"
S3_ACCESS_KEY="minioadmin"
S3_SECRET_KEY="minioadmin"
S3_BUCKET_NAME="rd-evolution-files"
```

### 3. Cài đặt thư viện & Chạy Local
```bash
# Cài đặt dependencies
npm install

# Đồng bộ cơ sở dữ liệu & Seed dữ liệu mẫu
npx prisma db push
npx prisma db seed

# Chạy development server
npm run dev
```
Truy cập ứng dụng tại: **http://localhost:3000**

### 4. Chạy qua Docker Compose
```bash
docker compose up -d --build
```

---

## 👥 Tài khoản đăng nhập mẫu (Mật khẩu: `123456`)
- **Admin**: `admin@rdevolution.com` (IT/R&D Head)
- **Manager**: `manager@rdevolution.com` (Trưởng nhóm R&D)
- **Engineer**: `engineer@rdevolution.com` (Kỹ sư thiết kế 3D)
- **Viewer**: `viewer@rdevolution.com` (Bộ phận Sản xuất/QC)
