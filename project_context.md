# PROJECT CONTEXT: Arcane Touch — Roguelike Spire (PWA)

## 1. Tổng quan & Nền tảng
- **Thể loại:** Game arcade vẽ ký tự 1 nét liền kết hợp Roguelike (lấy cảm hứng từ *Magic Touch: Wizard for Hire*) và cơ chế vẽ Hán tự đa nét kích hoạt Tuyệt Kỹ (cảm hứng từ *Hwei - LoL*).
- **Nền tảng:** Thuần HTML5 Canvas + JavaScript ES Modules + PWA (`manifest.json`, `sw.js` Network-First), deploy trực tiếp lên **GitHub Pages**, không dùng công cụ build/bundler.
- **Mục tiêu hiển thị:** Tối ưu màn hình dọc trên Android (1 màn hình chơi duy nhất: Canvas phủ 100%, HUD nổi trong suốt, menu chờ nổi trên bầu trời, thanh Nộ trên mép tường đá, thanh phép + 3 nút dock `🧙 PHÁP SƯ` / `📖 BÍ KÍP` / `⚙️ CÀI ĐẶT` nằm gọn trên tường đá phía dưới).

## 2. Cấu trúc thư mục hiện tại
```text
/
├── index.html          # Khung UI 1 màn hình (CSS/JS ?v=8), Canvas, HUD, Dock dưới & 2 Modal overlay
├── style.css           # Giao diện pixel tối, viền độ hiếm, Bí kíp 5 tab, UI Tuyệt Kỹ Nộ, responsive mobile dọc
├── manifest.json       # Cấu hình cài đặt PWA toàn màn hình dọc
├── icon.svg            # Icon PWA
├── sw.js               # Service Worker (hiện tại: arcane-touch-v9), tự cache JS (gồm ultimates.js) & assets PNG
├── PROJECT_CONTEXT.md  # File ngữ cảnh dự án
├── assets/             # Ảnh PNG tách nền (tự co giãn + có pixel art dự phòng nếu thiếu file)
│   ├── wiz_{apprentice|pyro|chrono|chaos}_{idle|cast}.png
│   ├── knight.png, elite_knight.png, chest.png, potion.png, frog.png, dragon.png, boss.png
│   ├── tower.png (tự lật gương cho tháp phải; tùy chọn tower_right.png)
│   ├── flame.png (hoặc chuỗi 3 frame flame_1.png, flame_2.png, flame_3.png)
│   └── bg_eclipse.png, bg_bloodmoon.png, bg_california.png, bg_doomsday.png
└── js/
    ├── config.js       # BALANCE (gồm thông số Nộ), BACKGROUNDS, 24 ký hiệu, 15 phép, 5 Hán tự & 10 Tuyệt Kỹ, 4 pháp sư, 38 thẻ, 18 cổ vật, 6 skill Elite, 7 skill Boss
    ├── gestures.js     # $1 Unistroke (24 nét liền) + $P Point-Cloud (`KanjiRecognizer` đa nét rời cho 5 Hán tự), lưu mẫu tay (`localStorage`)
    ├── sprites.js      # Bộ nạp PNG ngoài (draw tự scale, getFlame 1–3 frame, drawCover cho BG) + sprite pixel dự phòng
    ├── audio.js        # Bộ tổng hợp âm thanh chiptune 8-bit bằng Web Audio API (thêm `ultimate`, `sniper`, `slash`)
    ├── vfx.js          # Bầu trời động mặc định (tự ẩn khi chọn BG tùy chỉnh), hạt sáng (lighter), sét, hit-stop, rung màn hình
    ├── spells.js       # Logic 15 phép thuật, Rồng lửa khổng lồ uốn lượn 3 vòng (trail segments), hiệu ứng Echo & Hazards
    ├── ultimates.js    # Logic & VFX trọn bộ 10 Tuyệt Kỹ Hán tự (mảng `r.ultimates` độc lập) + cơ chế vuốt ngắm bắn 4 phát của Jhin
    ├── enemies.js      # Logic sinh lính, 6 skill Elite, 7 skill Boss, trạng thái trói dây leo (`rooted`), hóa đá (`petrified`) & tương tác Golem/Thiên Bản Anh
    ├── codex.js        # Modal Bí kíp 5 tab (15 Phép + trang bị / 10 Tuyệt Kỹ Nộ + lọc Hán tự / 38 Thẻ + lọc hệ / 18 Cổ vật / Địch & Bóng)
    ├── ui.js           # Điều phối HUD, Spell Bar, Draft thẻ, Shop, Lò rèn, Settings (chọn BG, độ trễ chốt nét Hán tự), Cheat Menu (🔥 FULL NỘ) & Dạy/Test nét 5 Hán tự
    └── game.js         # Nhạc trưởng: vòng lặp 60fps, cảm ứng 1 nét ($1) & đa nét ($P), Thanh Nộ/Slow-mo, phá bóng/combo, Auto-Save & vẽ pháo đài 2 tháp đuốc lửa
