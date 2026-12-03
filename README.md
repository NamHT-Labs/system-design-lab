# System Design Studio — AlgoMaster Interactive Lab

Ứng dụng học **System Design** trực quan bằng tiếng Việt theo lộ trình 20 chương của **AlgoMaster**, kết hợp sơ đồ **Isometric 2.5D**, trắc nghiệm thực hành, sổ tay tra cứu (Cheatsheets) và **Phòng Lab 3D** mô phỏng hệ thống đặt hàng.

## Kiến trúc thư mục

Dự án tuân theo kiến trúc phân lớp (Layered + Feature-oriented), tách biệt hoàn toàn giữa **Next.js Entrypoints (`app/`)**, **Domain/UI (`src/`)**, **Static 3D Lab (`public/lab/`)** và **Tests (`tests/`)**:

```text
system-design-lab/
├── app/                         # Next.js App Router entrypoints (giữ thật mỏng)
│   ├── layout.jsx               # Fonts, metadata, theme hydration
│   └── page.jsx                 # Kết nối hooks & layout components
├── src/
│   ├── styles/
│   │   └── globals.css          # Design tokens (Light/Dark) & toàn bộ CSS hệ thống
│   ├── lib/                     # Pure helpers không phụ thuộc React
│   │   ├── storage.js           # Safe localStorage wrapper (prefix `sd-`)
│   │   └── text.js              # Chuẩn hóa tìm kiếm tiếng Việt không dấu
│   ├── hooks/                   # State & tương tác trình duyệt
│   │   ├── useStudioState.js    # Quản lý bài học, bước, theme, tiến độ, lịch sử
│   │   └── useKeyboardNav.js    # Phím tắt toàn cục (← → R Space ⌘K Esc)
│   ├── data/                    # Dữ liệu thuần (tách khỏi logic UI)
│   │   ├── modules.js           # Danh mục 20 chương AlgoMaster
│   │   ├── cheatsheets.js       # Bảng so sánh trade-off & con số độ trễ
│   │   ├── curriculum.js        # Barrel export (MODULES, LESSONS)
│   │   └── lessons/             # Nội dung bài học chia theo nhóm miền kiến thức
│   │       ├── foundations.js   # Chương 00–06
│   │       ├── data-arch.js     # Chương 07–13
│   │       └── scale-ops.js     # Chương 14–19
│   └── components/              # UI components phân theo tính năng
│       ├── layout/              # Topbar, Sidebar
│       ├── learn/               # LearnView, IsoDiagram, GuideRail
│       ├── practice/            # PracticeView (Quiz + Ghi chú)
│       ├── cheatsheets/         # CheatsheetsView
│       ├── lab/                 # LabView (nhúng /sandbox.html)
│       └── common/              # CommandPalette (⌘K)
├── public/
│   ├── sandbox.html             # Entrypoint Phòng Lab 3D độc lập
│   └── lab/                     # Single Source of Truth cho Phòng Lab 3D
│       ├── engine.mjs           # Generator engine mô phỏng (có unit test)
│       ├── app.mjs              # Điều khiển canvas 2D/3D
│       └── style.css            # CSS riêng của Phòng Lab
├── tests/                       # Unit & integrity tests (Node built-in test runner)
│   ├── curriculum.test.mjs      # Kiểm tra tính toàn vẹn 20 chương & sơ đồ bài học
│   └── lab-engine.test.mjs      # Kiểm tra Cache, LB Failover, Idempotency, Outbox
├── jsconfig.json                # Path alias `@/*` → `./src/*`
└── next.config.mjs              # Static export (`output: 'export'`)
```

## Lệnh phát triển

```bash
npm run dev      # Chạy môi trường phát triển Next.js
npm test         # Chạy toàn bộ test kiểm tra dữ liệu bài học & Lab engine
npm run build    # Xuất bản static build ra thư mục out/
npm start        # Chạy static server tại http://127.0.0.1:8174
```

## Hướng dẫn thêm bài học mới
1. Thêm object bài học vào tệp tương ứng trong `src/data/lessons/` (`foundations.js`, `data-arch.js` hoặc `scale-ops.js`) với `moduleIndex` (0–19), `steps`, `learnGoals`, `quiz`, `exercise`.
2. Chạy `npm test` để xác minh không có `node`/`edge` hỏng hoặc trùng `id`.
3. Chạy `npm run build` để kiểm tra build tĩnh.
