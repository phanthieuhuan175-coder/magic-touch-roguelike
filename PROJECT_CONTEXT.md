# PROJECT CONTEXT: Arcane Touch — Roguelike Spire (PWA)

## 1. Tổng quan & Nền tảng
- **Thể loại:** Game arcade vẽ ký tự 1 nét kết hợp Roguelike (lấy cảm hứng từ *Magic Touch: Wizard for Hire*).
- **Nền tảng:** Thuần HTML5 Canvas + JavaScript ES Modules + PWA (`manifest.json`, `sw.js` Network-First), deploy trực tiếp lên **GitHub Pages**, không dùng công cụ build/bundler.
- **Mục tiêu hiển thị:** Tối ưu màn hình dọc trên Android (1 màn hình chơi duy nhất: Canvas phủ 100%, HUD nổi trong suốt, menu chờ nổi trên bầu trời, thanh phép + 3 nút dock `🧙 PHÁP SƯ` / `📖 BÍ KÍP` / `⚙️ CÀI ĐẶT` nằm gọn trên tường đá phía dưới).

## 2. Cấu trúc thư mục hiện tại
```text
/
├── index.html          # Khung UI 1 màn hình, Canvas, HUD, Dock dưới & 2 Modal overlay
├── style.css           # Giao diện pixel tối, viền độ hiếm, responsive mobile dọc
├── manifest.json       # Cấu hình cài đặt PWA toàn màn hình dọc
├── icon.svg            # Icon PWA
├── sw.js               # Service Worker (hiện tại: arcane-touch-v5), tự cache assets PNG
├── PROJECT_CONTEXT.md  # File ngữ cảnh này
├── assets/             # Ảnh PNG tách nền (tự co giãn + có pixel art dự phòng nếu thiếu file)
│   ├── wiz_{apprentice|pyro|chrono|chaos}_{idle|cast}.png
│   └── knight.png, elite_knight.png, chest.png, potion.png, frog.png, dragon.png, boss.png
└── js/
    ├── config.js       # BALANCE (kích thước/tốc độ), 24 ký hiệu, 15 phép, 4 pháp sư, 36 thẻ, 16 cổ vật, 6 skill Elite, 7 skill Boss
    ├── gestures.js     # Thuật toán $1 Unistroke khóa hướng, mẫu 24 nét, lưu mẫu tay tùy chỉnh (localStorage)
    ├── sprites.js      # Bộ nạp PNG ngoài (tự scale theo chiều cao) + sprite pixel dự phòng
    ├── audio.js        # Bộ tổng hợp âm thanh chiptune 8-bit bằng Web Audio API (không cần MP3)
    ├── vfx.js          # Bầu trời động theo Wave, núi hậu cảnh, hạt sáng (lighter), sét, hit-stop, rung màn hình
    ├── spells.js       # Logic 15 phép thuật, Rồng dài uốn lượn 3 vòng (trail segments), hiệu ứng Echo & Hazards
    ├── enemies.js      # Logic sinh lính, 6 skill Elite Knight, 7 skill Boss & chuỗi niệm chú Boss
    ├── codex.js        # Modal Bí kíp 4 tab (Phép + trang bị / 36 Thẻ + lọc hệ / 16 Cổ vật / Địch & Bóng)
    ├── ui.js           # Điều phối HUD, Spell Bar, Draft thẻ (có Reroll & độ hiếm), Shop, Lò rèn, Settings & Cheat Menu
    └── game.js         # Nhạc trưởng: vòng lặp 60fps, cảm ứng vẽ nét, phá bóng/combo, Auto-Save & vẽ pháo đài 2 tháp đuốc lửa
