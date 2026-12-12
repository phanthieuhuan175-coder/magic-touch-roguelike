# PROJECT CONTEXT: Arcane Touch — Roguelike Spire (PWA)

## 1. Tổng quan & Nền tảng
- **Thể loại:** Game arcade vẽ ký tự 1 nét kết hợp Roguelike (lấy cảm hứng từ *Magic Touch: Wizard for Hire*).
- **Nền tảng:** Thuần HTML5 Canvas + JavaScript ES Modules + PWA (`manifest.json`, `sw.js` Network-First), deploy trực tiếp lên **GitHub Pages**, không dùng công cụ build/bundler.
- **Mục tiêu hiển thị:** Tối ưu màn hình dọc trên Android (1 màn hình chơi duy nhất: Canvas phủ 100%, HUD nổi trong suốt, menu chờ nổi trên bầu trời, thanh phép + 3 nút dock `🧙 PHÁP SƯ` / `📖 BÍ KÍP` / `⚙️ CÀI ĐẶT` nằm gọn trên tường đá phía dưới).

## 2. Cấu trúc thư mục hiện tại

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
###3. Tính năng đã hoàn thiện
24 ký hiệu 1 nét liền: 8 bóng thường (—, |, V, ^, >, <, Z, O), 1 bóng bẫy (L - cấm vẽ), 15 phép (⚡, W, N, △, ★, @, Ω, ∞, M, ♥, α, Σ, ℓ, S, 3).

4 Pháp sư mở khóa bằng vàng: Tập Sự, Hỏa Pháp Sư, Thời Gian, Hỗn Loạn.

Roguelike 5 tầng:

36 Thẻ nâng cấp (6 Hệ: Lôi, Băng, Hỏa, Gió, Mực/Phép, Đánh đổi) có phân độ hiếm (Thường / Hiếm / Huyền thoại), cộng dồn cấp (maxStack), và nút Đổi lại (Reroll).

16 Cổ vật hiếm (mở ô phép thứ 4, miễn nhiễm bẫy, miễn phí Reroll, lãi vàng, tự hồi Mana...).

Chọn nhánh mỗi 2 Wave: Lò rèn yểm bùa ký hiệu / Cửa hàng / Wave Tinh Anh.

Kẻ địch & Boss:

Bóng đặc biệt: Bóng Băng (2 hit), Bóng Bom (nổ lan), Bóng Tắc Kè (tự đổi ký hiệu), Bóng Bẫy L (khóa tay 1s).

6 Skill Lính Tinh Anh (mỗi con 1 skill + icon dưới chân): Bơm Bóng, Tăng Tốc, Hút Mana, Đảo Ký Hiệu, Hào Quang, Hỏa Mù.

7 Skill Boss (mỗi Boss có 3 skill chớp sáng cảnh báo + chuỗi niệm chú): Mây Mù, Triệu Hồi, Bão Trọng Lực, Mưa Bẫy, Loạn Ký Hiệu, Khóa Phép, Quá Tải Chuỗi.

Bí kíp (Codex): 4 tab tra cứu toàn bộ phép, 36 thẻ (có lọc hệ), 16 cổ vật, bóng đặc biệt, skill Elite & Boss; đánh dấu đồ đang sở hữu trong ván.

Settings & Sandbox Cheat Menu: Tắt hồi chiêu, Free Cast 15 phép không cần điều kiện, Bất tử, Tốc độ 0.5x–2.5x, Mở Draft/Cổ vật/Gọi Boss/+500 vàng, Tự dạy lại nét vẽ tay (localStorage).

4. Quy ước kỹ thuật cần giữ khi cập nhật
Canvas dùng hệ tọa độ logic rộng 360px, cao 580–860px theo tỷ lệ màn hình, groundY = h - 152, imageSmoothingEnabled = false.

Thông số cân bằng hình ảnh & tốc độ nằm tập trung trong BALANCE ở đầu js/config.js.

Khi thêm/sửa file JS hoặc CSS, luôn tăng số version trong sw.js (CACHE_NAME) và query ?v= ở index.html để Android tự dọn cache cũ.

localStorage keys: mt_meta_v1, mt_run_v1, mt_settings_v1, mt_custom_gestures_v1.

5. Kế hoạch tiếp theo (Backlog)
Thiết kế & triển khai phép thứ 16: Triệu hồi (Summon) — chọn ký hiệu thứ 25 không trùng hình học, triệu hồi ngẫu nhiên các sinh vật có kỹ năng hỗ trợ riêng (kèm hỗ trợ ảnh PNG trong assets/).

6. Hướng dẫn bắt đầu chat mới
Dán toàn bộ file này vào đầu hội thoại, nêu rõ tính năng muốn làm, và chỉ cần đính kèm 1–2 file .js liên quan (VD: thêm phép mới → gửi js/config.js + js/spells.js).
