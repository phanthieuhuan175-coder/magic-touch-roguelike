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
├── sw.js               # Service Worker arcane-touch-v17, cache cả phòng thử và atlas Purifier
├── purifier.html       # Phòng thử hoạt ảnh mở từ menu chính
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
    ├── animation.js    # Hoạt ảnh nhân vật, sprite sheet, điểm xoay, điểm gắn và bộ phận tách rời
    ├── audio.js        # Bộ tổng hợp âm thanh chiptune 8-bit bằng Web Audio API (thêm `ultimate`, `sniper`, `slash`)
    ├── vfx.js          # Bầu trời động mặc định (tự ẩn khi chọn BG tùy chỉnh), hạt sáng (lighter), sét, hit-stop, rung màn hình
    ├── spells.js       # Logic 15 phép thuật, Rồng lửa khổng lồ uốn lượn 3 vòng (trail segments), hiệu ứng Echo & Hazards
    ├── ultimates.js    # Logic & VFX trọn bộ 10 Tuyệt Kỹ Hán tự (mảng `r.ultimates` độc lập) + cơ chế vuốt ngắm bắn 4 phát của Jhin
    ├── enemies.js      # Logic sinh lính, 6 skill Elite, 7 skill Boss, trạng thái trói dây leo (`rooted`), hóa đá (`petrified`) & tương tác Golem/Thiên Bản Anh
    ├── codex.js        # Modal Bí kíp 5 tab (15 Phép + trang bị / 10 Tuyệt Kỹ Nộ + lọc Hán tự / 38 Thẻ + lọc hệ / 18 Cổ vật / Địch & Bóng)
    ├── ui.js           # Điều phối HUD, Spell Bar, Draft thẻ, Shop, Lò rèn, Settings (chọn BG, độ trễ chốt nét Hán tự), Cheat Menu (🔥 FULL NỘ) & Dạy/Test nét 5 Hán tự
    └── game.js         # Nhạc trưởng: vòng lặp 60fps, cảm ứng 1 nét ($1) & đa nét ($P), Thanh Nộ/Slow-mo, phá bóng/combo, Auto-Save & vẽ pháo đài 2 tháp đuốc lửa
```

## 3. Hoạt ảnh nhân vật

- `game.animation` lưu tư thế từng đối tượng trong WeakMap. Dùng `update(dt, run)` theo thời gian trận đấu. Không ghi tư thế vào đối tượng gameplay hoặc dùng Math.random khi vẽ.
- `bind(actor, rig)` tạo tư thế riêng từ `rig.parts`, theo thứ tự vẽ từ sau ra trước. Khai báo cha trước con. Bộ phận có `id`, `parent`, `x/y` tính từ khớp cha, `pivotX/pivotY` tính từ góc trên trái khung ảnh. Góc xoay dùng radian. Bộ phận trống có thể làm điểm gắn nòng súng.
- Gán ảnh đã nạp vào `image` hoặc `clips.idle`, `clips.hit`, `clips.fall` và các tên riêng. Clip dùng `image, width, height, fps, count`. Khung chạy từ trái sang phải, xuống hàng theo `columns`, bắt đầu tại `first` tính từ 0. Đặt `loop: false` để giữ khung cuối. Gọi `play(actor, name, true)` khi cần phát lại từ đầu.
- Cập nhật các khớp trên `state.pose`, gọi `positionPose(pose, x, y, scale, rotation)` rồi `drawPose(ctx, pose)`. Dùng `worldX/worldY` của điểm gắn cho hiệu ứng. `breakPart(actor, id, vx, vy)` tách ảnh sau khi đã tính tư thế. Trạng thái phá giáp và sát thương vẫn do gameplay quản lý.
- Knight và Elite dùng đường cắt riêng cho bố cục PNG 160×160 hiện tại. Nếu thay hình cùng kích thước nhưng khác dáng, điều chỉnh `knightRig`. Kích thước khác hoặc thiếu PNG sẽ dùng cách vẽ cũ.
- Kiểm thử với Node 24 bằng `node --test tests/animation.test.mjs`.

## 4. Purifier MK-I trong wave · Giai đoạn 2H–2I

2I · `js/purifier_fx.js` vẽ cổng, hư hại theo khớp và mảnh giáp trong wave. `SoundEngine.purifier` phát âm báo theo sự kiện, tôn trọng cài đặt SFX. Riêng wave 4 cộng 0,8 giây vào khoảng chờ sinh quái kế tiếp sau MK-I. Bí Kíp → Địch dùng bộ khớp riêng cho chân dung. Phòng thử 2G vẫn giữ nhịp cũ.

`js/purifier_wave.js` dùng lại PurifierFight. Một kỵ sĩ thay một lượt sinh ở giữa wave 4, 9, 14… hoặc wave Tinh Anh từ wave 4, trừ boss. Dễ trước wave 9, Thường trước wave 14, Khó từ 14. Nếu atlas chưa sẵn sàng thì sinh quái thường. `run.purifier` độc lập với danh sách bóng, chặn hoàn thành wave đến khi rơi xong. Bản lưu giữ cơ chế bắt đầu lại từ đầu wave.

Không giới hạn 25 giây. Mỗi đòn mất 1 máu. Barrier chặn mọi đòn, Fire Wall và Golem chặn cận chiến. Nét phá lõi hoặc ngắt khiên +5 Nộ, ngắt bắn +10, Perfect +25. Giao Kèo Bóng Tối đổi O → Z thành V → ngang. Hạ kỵ sĩ được 150 điểm và 35 vàng cơ bản, áp dụng Unicorn và hệ số vàng.

Sét, Nuke, Meteor, Dragon, vụ nổ Black Hole và Gun Hat khi hết mục tiêu bóng gây sát thương vai, ưu tiên vai khiên, hồi 1 giây giữa các lần trúng phép. Trường khiên/húc và lõi ngực kháng phép thường. Blizzard và Tornado khống chế sau khi mất khiên. Slow Time làm chậm. Frog, Illusion và hiệu ứng Kaleidoscope không biến đổi lõi. Midas vẫn tác động lên kinh tế của ván. Tuyệt kỹ Nộ xuyên khiên và đánh được động cơ. Chạy `node --test tests/*.test.mjs`.

### Phòng thử Purifier MK-I · Giai đoạn 2D–2G

2G bổ sung ba độ khó Dễ, Thường, Khó với hệ số thời gian 1,25 / 1 / 0,8 cho khiên, ngắm bắn và lao tới. Đổi độ khó khi tạm dừng sẽ đặt lại trận. Kỵ sĩ lướt ngang khi trúng vai, vẫn nhận nét ở mọi vị trí. Mỗi lần dựng khiên thứ 3 / 2 / 1 hoặc khi súng nứt, kỵ sĩ nối thẳng sang ngắm bắn nếu chưa bị ngắt. Mất súng sẽ húc khiên gây 1 sát thương (vẽ < để ngắt), mất khiên rút ngắn 25% thời gian ngắm. Hiệu ứng vỡ giáp dùng Canvas.

Mặc định mở **Chiến đấu**. Nhấn Bắt đầu để bảo vệ thành 3 máu trong giới hạn 25 giây. Trong `js/purifier_combat.js`, vẽ < hạ khiên, vẽ > khi có laser để ngắt bắn (thả trong 0,25 giây cuối để phản đạn). Mất hai vai, kỵ sĩ lao vào thành sau 3 giây ở mức Thường, gây 2 sát thương. Đủ 100 Nộ có thể làm choáng 3 giây. Đổi chế độ hoặc ẩn trang sẽ tạm dừng. Chạy `node --test tests/*.test.mjs` để kiểm tra.

Chọn **Thử phá lõi** để luyện riêng. Trong `js/purifier_cores.js`, mỗi lõi có 2 lớp. Theo phía người xem, vai trái V → ngang tắt súng, vai phải mũ → dọc tắt khiên. Phá cả hai để mở ngực O → Z. Nét O khép kín có thể bắt đầu ở nhiều vị trí. Không ghi trạng thái lõi vào bản lưu. Chọn **Hoạt ảnh** để kiểm tra toàn bộ tư thế mà không ảnh hưởng đến lượt phá lõi. Chạy `node --test tests/purifier_cores.test.mjs` để kiểm tra.

Mở game qua HTTP và chọn **Phòng thử · Purifier MK-I** ở menu chính. Trang `purifier.html` dùng `js/purifier_lab.js` để điều khiển 8 hoạt ảnh, không tham gia wave chính và không ghi bản lưu. Kéo thanh thời gian để dừng tại một khung. Bật **Khớp** để kiểm tra điểm xoay và **82 px** để xem kích thước dự kiến trong trận.

`js/purifier.js` đọc hai tệp rig và ba atlas trong `assets/enemies/inquisitor/purifier/`. Mỗi lần gọi `await loadPurifier()` trả về một tư thế riêng, dùng chung ảnh đã giải mã. Gọi `drawPurifier(ctx, puppet, action, time, x, y, height, joints)` với thời gian tuyệt đối tính bằng giây trong đoạn từ 0 đến `actions[action][1]`. Điểm bắn sau khi vẽ là `puppet.pose.get('muzzle')` với tọa độ `worldX`, `worldY`. Phần ngắm, đạn, khiên và hư hỏng chỉ mô phỏng hình ảnh. Chưa có AI, sát thương hay sinh quái cho Purifier.

## Giai đoạn 3 · Xạ Thủ Phán Quyết
Từ purifier.html mở verdict.html. Bản thử riêng dùng lại giáp MK-I, súng và drone vẽ bằng Canvas. Logic trong js/verdict.js, hiển thị trong js/verdict_lab.js. Chưa sinh trong wave. Cache v18.

## 3E · Drone chiến thuật MK-II
Phòng thử verdict.html, cache v21. V tăng tốc ngắm và cấp đạn xuyên khiên ở lượt lẻ. ∧ tạo ảnh ảo đến trước phát bắn 0,5 giây. Phá drone gây choáng 0,85 giây. Mất cả hai mở O → Z → O và loạt hai phát thường. Phản đạn trong 0,25 giây cuối ưu tiên phá V. Chưa đưa MK-II vào wave chính.

## 3F · Kho đạn MK-II
Phòng thử verdict.html, cache v22. Luân phiên xuyên giáp, EMP, phân tách, hành quyết. Đổi loại khi tạm dừng đặt lại trận. Mất V chuyển đạn xuyên giáp thành EMP. Mất cả hai drone chuyển sang phân tách rồi EMP. Khiên hồi 6 giây, EMP khóa 3 giây nếu không có khiên. Phân tách gây tổng 1 sát thương, có thể ngắt bằng nét ngang. Hành quyết ngắm 3 giây, gây 2 sát thương khi không có khiên.

## 3H · Xạ Thủ Phán Quyết trong trận
js/verdict_wave.js dùng Verdict và bộ khớp MK-II. Wave 7, 12, 17… thay một lượt sinh. Wave 17, 27, 37… MK-I xuất hiện ở 50%, MK-II ở 57%. Khi MK-I đang báo đòn có hạn gần trùng, MK-II lùi thời điểm khai hỏa ngay từ lúc bật laser. AI đọc Mana, HP, Barrier và khóa phép trong ván. Barrier chặn mọi đạn trừ xuyên giáp. Phép công kích phá drone, tuyệt kỹ Nộ và nét vẽ phá giáp. Giao Kèo Bóng Tối đổi O Z O thành dọc V dọc. Thưởng cơ bản 35 vàng, 150 điểm. Không lưu trạng thái giữa wave. Cache v24.

## 3I · Đội hình Bài Trừ Dị Giáo
js/inquisitor_squad.js tạo liên kết khi MK-II xuất hiện cùng MK-I còn sống ở wave 17, 27, 37… Khiên xanh chặn phép thường và khống chế lên MK-II. Nét vẽ và Nộ vẫn xuyên. MK-II rút ngắn nạp đạn khi MK-I xung kích, không bỏ qua choáng. Cuồng nộ giảm 25% khoảng nghỉ và 10% thời gian báo đòn kế tiếp với sàn ngắm 1,15s cho MK-II. Cộng 40 vàng cơ bản và 200 điểm một lần khi cả hai bị hạ sau liên kết. Cache v25.

## Giai đoạn 4 · Giám Mục Phong Ấn MK-III
bishop.html truy cập từ purifier.html. Phòng thử riêng dùng hình mẫu và cơ chế giáp rút gọn của MK-I, MK-II. js/bishop.js quản lý phong ấn, nhiễu, Thánh vực, sửa giáp và Di ngôn. js/bishop_lab.js vẽ hào quang và nhận nét. Chưa đưa vào wave chính. Cache v26.

## 4B · Bộ khớp MK-III
js/bishop_parts.js chứa vùng tách từ bishop_mk3.png. Atlas và tọa độ 16 lớp trong assets/enemies/inquisitor/bishop/parts/. js/bishop_rig.js dùng hệ khớp chung với 3 vòng hào quang Canvas. Phóng to tạm dừng trận, bỏ chọn và bấm Tiếp tục để chơi. Cache v27.

### MK-III 4C — Hoạt ảnh nghi thức
Trong bishop.html, BishopTrial.effect đánh dấu thời điểm và mục tiêu để bishop_fx.js điều khiển bộ khớp cùng hiệu ứng ban phước, phong ấn, nhiễu, Thánh vực, sửa giáp, gián đoạn và Di ngôn. Di ngôn truyền tới đồng đội còn sống. Nút Di ngôn tạm dừng trận và minh họa với hai đồng đội. Chưa đưa MK-III vào các đợt địch chính.

### MK-III 4D — Thánh Ấn công nghệ
Bản thử bishop.html. Chạm vệ tinh để phá vĩnh viễn trong trận. Mỗi ấn nạp 1/18 thanh mỗi giây. Đầy thanh tăng thời lượng nghi thức tiếp theo thêm 1s hoặc sửa thêm 1 giáp. Phá hết xóa năng lượng và tắt Di ngôn. Nếu còn ấn và đồng đội sống, hồi 1 giáp cho một mục tiêu bị thương và tăng tốc đánh 50% trong 2s mỗi ấn. Xem trước mô phỏng hai đồng đội với số ấn hiện tại.

### MK-III 4E — AI chiến thuật trong bishop.html
BishopTrial chọn nghi thức theo đội hình, giáp và thời điểm đánh thường của MK-I/II trong bản thử. Chốt nghi thức và mục tiêu khóa khi còn 1,5s. Đếm phép dùng thành công trong trận. Ưu tiên cứu đồng đội còn 1 giáp, che đòn sắp tới trong 1,9s sau khi niệm. Mỗi ấn vỡ tăng tốc và mở rộng quỹ đạo. Còn 1 ấn giảm chu kỳ kế tiếp từ 3,8s còn 3s. Cô độc thay đánh thường bằng Phán quyết gây 1 sát thương, chặn bằng Khiên hoặc ngắt bằng >, cường hóa rút thêm 0,5s cho chu kỳ sau. Chưa tích hợp vào chiến dịch.

### MK-III 4F — Trinity Protocol
bishop.html bật new BishopTrial(true). Sau 3s, ưu tiên Đại Thanh Trừng nếu còn ấn và đủ đội. Tiếp theo luân phiên Pháo Đài và Bản Án tùy thành viên sống. Hợp lực 3s, nghỉ tối thiểu 5s, không bắt đầu giữa cảnh báo nghi thức. Tạm ngưng đánh thường và niệm phép khi hợp lực. Hạ thành viên tham gia sẽ ngắt. Đại Thanh Trừng gây 2 sát thương, vẽ > rồi < hoặc phá ấn cuối. Pháo Đài gây 1 sát thương và bảo vệ MK-III 2s, vẽ <. Bản Án dùng Verdict.beginAim với năng lượng ấn thay cho mana trong bản thử, V chống xuyên giáp, ngang chống phân tách, > chống EMP hoặc hành quyết. Drone là hiệu ứng ngắm, chưa có mục tiêu riêng. MK-I và MK-II dùng ảnh tham chiếu cùng hệ giáp của BishopTrial, không thay đổi chiến dịch. Nút xem trước Đại Thanh Trừng độc lập với trận.

### MK-III 4G — Chiến trường Tam Vị
bishop_lab.js và trinity_rig.js dùng chung bộ khớp MK-I/II/III trong trận và xem trước. Choreography lấy giây từ lúc liên kết, giải phóng ở 3s hoặc chuyển sang phản ứng gián đoạn ngay khi bị phá. Rung nhẹ khi Đại Thanh Trừng phát nổ, tắt rung theo prefers-reduced-motion. Chạm drone theo tọa độ khớp trên canvas. Mất cả hai khóa Bản Án đến hết trận, không vô hiệu hóa Đại Thanh Trừng. Chỉ thay đổi sân thử bishop.html, không thêm đội hình vào chiến dịch.
