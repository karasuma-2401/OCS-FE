# OCS Frontend — Hệ thống Quản lý Cửa hàng Ký gửi Quần áo (Old Clothes Store)

Ứng dụng Web duy nhất cho **OCS (Old Clothes Store)**, phục vụ song song hai nhóm người dùng: **Khách hàng / Người ký gửi** (khám phá danh mục sản phẩm độc bản, đặt lịch ký gửi, theo dõi hợp đồng, xác nhận giải ngân) và **Nhân viên nội bộ cửa hàng** (kiểm định tiếp nhận, quản lý kho & in tem mã vạch Code 128, Web POS quét mã & thanh toán VietQR động, xử lý sự cố/hết hạn, quyết toán, báo cáo doanh thu & phân quyền RBAC).

> **Đồ án môn học:** Phương pháp phát triển phần mềm hướng đối tượng (`SE100.R112`)  
> **Đơn vị:** Khoa Công nghệ Phần mềm — Trường Đại học Công nghệ Thông tin, ĐHQG-HCM (UIT)  
> **Giảng viên hướng dẫn:** ThS. Huỳnh Thị Hồ Mộng Trinh  
> **Repository Backend:** [karasuma-2401/OCS-BE](https://github.com/karasuma-2401/OCS-BE)

---

## Mục lục

- [Hình ảnh giao diện sản phẩm](#hình-ảnh-giao-diện-sản-phẩm)
- [Kiến trúc & Công nghệ sử dụng](#kiến-trúc--công-nghệ-sử-dụng)
- [Phân hệ chức năng](#phân-hệ-chức-năng)
- [Cơ chế Xác thực & Phiên làm việc (Auth Architecture)](#cơ-chế-xác-thực--phiên-làm-việc-auth-architecture)
- [Cấu trúc mã nguồn & Quy ước phát triển](#cấu-trúc-mã-nguồn--quy-ước-phát-triển)
- [Chạy trên môi trường phát triển (Local)](#chạy-trên-môi-trường-phát-triển-local)
- [Kiểm thử, Build & Deploy](#kiểm-thử-build--deploy)
- [Đánh giá & Hướng phát triển](#đánh-giá--hướng-phát-triển)
- [Thành viên thực hiện & Đóng góp (Contributors)](#thành-viên-thực-hiện--đóng-góp-contributors)

---

## Hình ảnh giao diện sản phẩm

### Cổng Khách hàng & Người ký gửi
| Trang chủ giới thiệu & Quy trình ký gửi | Danh mục sản phẩm độc bản (`/catalog`) |
| :---: | :---: |
| <img src="docs/images/home.jpg" alt="Trang chủ OCS" height="360" /> | <img src="docs/images/catalog.jpg" alt="Danh mục sản phẩm OCS" height="360" /> |

### Vận hành Cửa hàng (Tiếp nhận, Hợp đồng, Kho & Mã vạch)
| Tổng quan cửa hàng & Báo cáo | Tiếp nhận & Lập hợp đồng ký gửi |
| :---: | :---: |
| <img src="docs/images/dashboard.jpg" alt="Tổng quan cửa hàng" /> | <img src="docs/images/reception.png" alt="Tiếp nhận ký gửi" /> |

| Trình soạn thảo mẫu hợp đồng (Tiptap) | Quản lý sản phẩm & Kho |
| :---: | :---: |
| <img src="docs/images/contract-template.png" alt="Soạn thảo mẫu hợp đồng" /> | <img src="docs/images/inventory.png" alt="Quản lý kho sản phẩm" /> |

### Web POS tại quầy, VietQR, Quyết toán & Phân quyền
| In tem mã vạch Code 128 | Bán hàng Web POS tại quầy |
| :---: | :---: |
| <img src="docs/images/barcode-print.jpg" alt="In tem mã vạch Code 128" /> | <img src="docs/images/pos-cart.jpg" alt="POS bán hàng tại quầy" /> |

| Thanh toán VietQR động (xác nhận Webhook) | Quyết toán & Giải ngân cuối đợt |
| :---: | :---: |
| <img src="docs/images/pos-vietqr.jpg" alt="Thanh toán VietQR" /> | <img src="docs/images/settlements.jpg" alt="Quản lý quyết toán" /> |

| Phân quyền theo chức năng (RBAC) | Kiến trúc tổng thể hệ thống |
| :---: | :---: |
| <img src="docs/images/rbac-permissions.png" alt="Phân quyền RBAC" /> | <img src="docs/images/system-architecture.png" alt="Kiến trúc hệ thống OCS" /> |

---

## Kiến trúc & Công nghệ sử dụng

Frontend tổ chức theo kiến trúc phân lớp dựa trên **React + TypeScript**, tách biệt rõ `pages` (định tuyến & trang), `components` (giao diện tái sử dụng & theo phân hệ), `api` (Axios client + interceptor), `auth` / `context` (xác thực & phân quyền) và `utils` / `types`.

<p align="center">
  <img src="docs/images/frontend-architecture.png" alt="Kiến trúc OCS Frontend" width="760" />
</p>

| Thành phần | Công nghệ & Thư viện |
| --- | --- |
| ⚛️ Core UI | **React 19**, **TypeScript ~5.7**, **Vite 6** |
| 🎨 Styling & Icon | **Tailwind CSS v4** (design tokens thương hiệu OCS), **Lucide React** |
| 🧭 Điều hướng | **React Router DOM 7** (lazy-loading route & `ProtectedRoute`) |
| 🌐 Giao tiếp API & Push | **Axios**, **Firebase SDK 13** (FCM Web Push & Service Worker) |
| 🏷️ Mã vạch & Máy quét | **JsBarcode** (Code 128), **@zxing/library** & **zxing-wasm** (Remote Camera Scanner) |
| 📝 Soạn thảo & Xuất file | **Tiptap 3** (Rich Text & Table cho mẫu hợp đồng), **ExcelJS** / **xlsx** (xuất báo cáo) |
| 🧪 Kiểm thử | **Node.js Test Runner** (`node --test`), `tsc --noEmit` |

---

## Phân hệ chức năng

1. **Khách hàng & Người ký gửi:**
   - **Trang chủ (`/`) & Ký gửi (`/consign`):** Giới thiệu mô hình ký gửi tuần hoàn, quy trình 4 bước và bảng tỷ lệ hoa hồng theo hạng thương hiệu.
   - **Danh mục sản phẩm (`/catalog`, `/explore`):** Tìm kiếm, lọc theo danh mục, mức giá, kích cỡ và xem bộ sưu tập ảnh từng món đồ độc bản.
   - **Đặt lịch ký gửi (`/appointments`):** Đặt lịch hẹn tiếp nhận trực tuyến theo khung giờ còn trống.
   - **Theo dõi ký gửi & Rút hàng (`/my-consignments`, `/my-withdrawals`):** Theo dõi trạng thái từng món hàng, xem hợp đồng, gửi yêu cầu rút hàng sớm, xác nhận nhận tiền quyết toán hoặc gửi khiếu nại.
   - **Thông báo & Hồ sơ (`/notifications`, `/profile`):** Trung tâm thông báo In-app/FCM và cập nhật thông tin tài khoản, ngân hàng nhận tiền.

2. **Nội bộ Cửa hàng (Nhân viên / Quản lý / Admin — `/shop/*`, `/admin/*`):**
   - **Tổng quan & Báo cáo (`/admin`):** Thống kê doanh số POS (tiền mặt & VietQR), báo cáo hoa hồng, báo cáo thu mua và lịch hẹn trong ngày; hỗ trợ xuất Excel.
   - **Lịch hẹn & Tiếp nhận (`/shop/appointment-slots`, `/shop/reception/new`, `/shop/reception/buyout/new`):** Quản lý khung giờ, tiếp nhận kiểm định ký gửi hoặc lập phiếu thu mua đứt.
   - **Hợp đồng & Mẫu hợp đồng (`/shop/contracts`, `/shop/contracts/new`, `/shop/contracts/template`):** Lập hợp đồng ký gửi, xem/in PDF và tùy chỉnh mẫu hợp đồng bằng trình soạn thảo Tiptap.
   - **Kho hàng, Kiểm kê & Mã vạch (`/admin/products`, `/shop/inventory/barcode`, `/shop/inventory/expiry`):** Quản lý danh mục/thương hiệu/vị trí kệ, kiểm kê tồn kho bằng quét mã, in tem Code 128 và xử lý hàng hết hạn.
   - **Web POS & Máy quét từ xa (`/admin/pos`, `/remote-scan`):** Quét mã vạch đưa vào giỏ, tính tiền mặt hoặc thanh toán VietQR động tự động đối soát webhook, in hóa đơn PDF; ghép nối điện thoại qua QR làm máy quét từ xa.
   - **Sự cố & Quyết toán:** Lập/duyệt biên bản sự cố kèm chứng cứ; lập, duyệt và chuyển khoản quyết toán cuối đợt.
   - **Quản trị hệ thống (`/shop/accounts`):** Quản lý tài khoản nhân sự/khách hàng, phân quyền động theo vai trò (RBAC), cấu hình tham số hệ thống và tra cứu Nhật ký thao tác (Audit Log).

---

## Cơ chế Xác thực & Phiên làm việc (Auth Architecture)

- **HttpOnly Cookie & CSRF:** Ứng dụng kết nối API qua proxy `/api` (cấu hình trong [vite.config.ts](vite.config.ts) trỏ về `http://localhost:5204` ở môi trường dev). Trình duyệt tự động nhận/gửi cookie `ocs_session`. Mọi mutation (`POST`, `PUT`, `DELETE`, `PATCH`) tự động đính kèm header `X-XSRF-TOKEN` từ `GET /api/auth/csrf`.
- **Trạng thái phiên chuẩn xác:** `AuthContext` quản lý 3 trạng thái `checking`, `authenticated`, `anonymous`. Khi ứng dụng mở hoặc quay lại tab (`focus` / `visibilitychange`), app tự động xác minh phiên từ endpoint `GET /api/auth/me`.
- **Đồng bộ đa tab:** Sự kiện đăng nhập / đăng xuất được đồng bộ tức thì giữa các tab trình duyệt thông qua `BroadcastChannel('ocs_auth_sync')`.
- **Bảo vệ Route:** `ProtectedRoute` kiểm tra vai trò (`Role.Code`) và quyền chi tiết (`permission`), ngăn chặn truy cập trái phép và kiểm soát safe return path nội bộ (chống Open Redirect).

---

## Cấu trúc mã nguồn & Quy ước phát triển

```text
frontend/
├── public/              # Tài nguyên tĩnh & firebase-messaging-sw.js
├── src/
│   ├── api/             # Axios client và API modules theo nghiệp vụ
│   ├── assets/          # Ảnh minh họa, logo thương hiệu
│   ├── auth/            # Kiểm tra quyền (permissions) & helper phân quyền
│   ├── components/
│   │   ├── customer/    # Component phân hệ khách hàng & người ký gửi
│   │   ├── layout/      # Navbar, Footer, AuthLayout, ProtectedRoute, authStyles.ts
│   │   ├── notifications/ # Component thông báo & FCM
│   │   ├── shared/      # UI Components dùng chung (Button, PasswordInput, Modal, Skeleton...)
│   │   └── shop/        # Component nghiệp vụ cửa hàng (POS, Inventory, Reception, Settlement, RBAC...)
│   ├── context/         # AuthContext & NotificationContext
│   ├── data/            # Dữ liệu tĩnh tham khảo
│   ├── hooks/           # Custom React hooks
│   ├── pages/           # 24 page modules gắn với route trong App.tsx
│   ├── styles/          # theme.css chứa design tokens dùng chung
│   ├── types/           # TypeScript interfaces/types
│   └── utils/           # Hàm tiện ích (format tiền/ngày, validation, lazyWithRetry...)
├── tests/               # 65 tệp kiểm thử tự động (.test.mjs)
├── docs/images/         # Ảnh kiến trúc & giao diện sản phẩm cho tài liệu
├── vercel.json          # Cấu hình rewrite reverse proxy /api & cache headers
└── vite.config.ts       # Cấu hình Vite dev server & proxy
```

### Quy ước component và CSS
- Component dùng chung nằm trong `src/components/shared`, mỗi component có file riêng và xuất qua `@/components/shared`. Chỉ đưa vào `shared` khi component tái sử dụng được mà không phụ thuộc nghiệp vụ cụ thể.
- `Button` dùng `variant="primary"` với màu hồng pastel; các biến thể `secondary`, `outline`, `ghost` và `danger` phục vụ từng ngữ cảnh. Dùng `PasswordInput` cho trường mật khẩu có nút ẩn/hiện.
- Tailwind được nạp từ `src/index.css`; token màu sắc, typography, breakpoint và keyframes tập trung tại `src/styles/theme.css`. Ưu tiên dùng token có sẵn và biến thể Tailwind (`hover:`, `max-[600px]:`, `motion-reduce:`); style xác thực tái sử dụng tập trung tại `src/components/layout/authStyles.ts`.

---

## Chạy trên môi trường phát triển (Local)

**Yêu cầu:** Node.js 20+ và npm 10+ (đồng thời chạy OCS Backend tại `http://localhost:5204` hoặc trỏ `VITE_API_URL` phù hợp).

1. **Clone repository và cài đặt thư viện:**

   ```powershell
   git clone https://github.com/karasuma-2401/OCS-FE.git
   cd OCS-FE
   npm install
   ```

2. **Tạo file môi trường `.env` từ mẫu:**

   ```powershell
   Copy-Item .env.example .env
   ```

   - Giữ `VITE_API_URL=/api` khi chạy local qua Vite proxy hoặc deploy Vercel dùng rewrite trong `vercel.json`.
   - Cấu hình thêm các biến `VITE_FIREBASE_*` và `VITE_FIREBASE_VAPID_KEY` nếu kiểm thử thông báo đẩy FCM Web Push.

3. **Khởi chạy Vite Dev Server:**

   ```powershell
   npm run dev
   ```

   Truy cập ứng dụng tại: `http://localhost:3000`.

---

## Kiểm thử, Build & Deploy

### Kiểm thử & Build Production

Bộ test Node (`tests/**/*.test.mjs`, gồm **65 tệp kiểm thử**) kiểm tra trực tiếp validation, logic POS, rút sớm, quyết toán, phân quyền, chuyển đổi lỗi `ProblemDetails` và các component chính:

```powershell
# Chạy toàn bộ test tự động (Node.js test runner)
npm test

# Kiểm tra lỗi kiểu dữ liệu TypeScript
npm run lint

# Đóng gói bản Production
npm run build
```

### Lưu ý khi Deploy (Vercel & Docker)
- **Deploy trên Vercel:** Kết nối repository qua Git Integration trên Vercel. Để trống `VITE_API_URL` hoặc đặt `/api` để sử dụng reverse proxy cùng origin tới API Backend được khai báo trong [vercel.json](vercel.json).
- **Build Docker / GHCR:** Docker build và workflow publish yêu cầu biến `VITE_API_URL` trỏ tới API HTTPS công khai gồm `/api` (ví dụ `https://api.example.com/api`). Vì giá trị được nhúng lúc build, nếu đổi URL cần build lại image. Do cookie sử dụng `SameSite=Lax`, Frontend và API cần cùng site hoặc đi qua reverse proxy cùng origin kèm cấu hình CORS/HTTPS phù hợp.

---

## Đánh giá & Hướng phát triển

- **Ưu điểm đạt được:** Truy vết trọn vòng đời từng món hàng bằng mã vạch độc bản; giảm sai sót khi bán tại quầy nhờ quét mã và đối soát VietQR qua webhook; bảng quyết toán tách dòng minh bạch (tiền bán, hoa hồng, phí dịch vụ, bồi thường) kèm cơ chế tự hoàn tất sau 48h; tách biệt quyền lập và quyền duyệt; kiểm soát thao tác nhạy cảm bằng Audit Log.
- **Hạn chế hiện tại:** POS phụ thuộc kết nối mạng (chưa có chế độ ngoại tuyến); chưa kiểm thử hiệu năng tải thực tế quy mô lớn hoặc thiết bị máy in tem/đầu đọc phần cứng chuyên dụng; chuyển khoản ngân hàng vẫn đối chiếu thủ công bằng mã giao dịch & ảnh chứng từ; mới phục vụ mô hình 1 cửa hàng & 1 kho trên trình duyệt web.
- **Hướng phát triển:** Thử nghiệm vận hành thực tế tại cửa hàng để tối ưu thời gian thao tác; kiểm thử chịu tải API & đồng thời POS; nâng cấp khả năng chống gián đoạn mạng tại quầy và mở rộng mô hình chuỗi nhiều chi nhánh.

---

## Thành viên thực hiện & Đóng góp (Contributors)

Dự án được thực hiện bởi **5 thành viên** lớp `SE100.R112` — Trường Đại học Công nghệ Thông tin (UIT):

| STT | Họ và tên | MSSV | Vai trò & Đóng góp chính |
| --- | --- | --- | --- |
| 1 | **Lê Minh Thắng** | `24521603` | Quản lý dự án & theo dõi tiến độ; xây dựng phân hệ Xác thực (Đăng ký, OTP, Quên mật khẩu), Quản lý sản phẩm & kho, Thanh toán VietQR & POS, Quyết toán, Thông báo (FCM & In-app) và tách Dashboard |
| 2 | **Nguyễn Chí Nguyên** | `24521186` | Phân tích nghiệp vụ & thiết kế kiến trúc hệ thống; phát triển phân hệ Quản lý tài khoản, Phân quyền theo chức năng (RBAC), Quản lý nhân viên, Khách hàng & Hồ sơ cá nhân, Hợp đồng của tôi, Rút hàng trước hạn & Xử lý hết hạn |
| 3 | **Nguyễn Gia Hưng** | `24520604` | Thiết kế CSDL & API Contract; phát triển Danh mục sản phẩm công khai (Catalog), Lập/xem/in Hợp đồng ký gửi PDF, In tem mã vạch Code 128, Xử lý sự cố & bồi thường, Phê duyệt quyết toán & tinh chỉnh UI/UX nội bộ |
| 4 | **Nguyễn An Thùy** | `24521753` | Thiết kế Sitemap/User Flow & Mockup UI Cửa hàng; phát triển phân hệ Đặt lịch & Quản lý khung giờ, Tiếp nhận ký gửi & Kiểm định sản phẩm, Báo cáo tài chính & Dashboard (xuất Excel/CSV), Cấu hình hệ thống & Nhật ký kiểm toán |
| 5 | **Nguyễn Ái My** | `24521092` | Khảo sát thị trường, đặc tả FR/NFR & Ma trận CRUD; hoàn thiện Design System, chuẩn hóa Layout/ProtectedRoute & thư viện UI dùng chung; phát triển Web POS (quét mã, giỏ hàng, thanh toán tiền mặt, in hóa đơn), Xác nhận giải ngân/khiếu nại của khách hàng & triển khai (Deploy) |
