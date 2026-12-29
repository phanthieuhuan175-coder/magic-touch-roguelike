# Purifier MK-I · 2C

Ghép với bộ 2B trong thư mục parts. Trái và phải theo góc nhìn người chơi. Ảnh assembly_preview.png được dựng bằng js/animation.js. Bên phải lần lượt là khung 82 px, quá tải và nứt. Đây là các tư thế kiểm tra, chưa chạy trong trận.

## Lắp ráp

1. Đọc equipment_rig.json và tệp base. Tạo root, các parts và sockets của 2B, sau đó đến parts và sockets của 2C. Dùng đúng atlas cho từng nhóm. Mỗi ô là clip một khung với count và fps bằng 1. Các PNG lẻ giữ nguyên lề, nếu dùng riêng đặt first bằng 0.
2. Sau bind, gán scaleX, scaleY và angle (radian) lên từng nút, mặc định 1, 1 và 0. Các hệ số tính tương đối với cha. Dùng positionPose trên toàn bộ khung với tỷ lệ chiều cao / 320. Dùng drawPose trên Map các nút theo drawOrder để tay che cán súng và khiên che tay. Không đổi thứ tự tính khớp theo thứ tự vẽ.
3. gripLeft gắn súng, gripRight gắn khiên. muzzle là tâm miệng nòng. Động cơ gắn vào backpack. Hai nút jet dùng cùng một ảnh exhaust riêng để thay đổi chiều dài lửa. Cụm lưng là phần dựng bổ sung theo những chi tiết nhìn thấy ở mẫu 2A.
4. Lõi thường dùng ảnh 2B. Khi cần, thay first, pivotX, pivotY, scaleX, scaleY và atlas bằng cấu hình cores.overload hoặc cores.cracked. Phần tử 0 là chestCore, phần tử 1 dùng chung cho coreLeft và coreRight. Đổi lại cấu hình gốc khi về trạng thái thường.

## Prompt tạo ảnh bằng công cụ tích hợp của ChatGPT

### Trang bị · tham chiếu purifier_mk1_reference.png

Use the supplied Purifier MK-I artwork as the exact design and style reference. Extract and complete the EQUIPMENT ONLY for this same original character. Generate ONE 3:2 landscape PNG with transparent background, 3 equal columns x 2 equal rows (SIX separate objects), generous transparent clear gutters, centered in each invisible square, fully inside each cell. Match the existing pixel art, chunky clean pixel steps and clusters, strong black outline, dark steel with cool grey violet reflections, brass bevels, left overhead highlights. No redesigns or additions. Preserve the original camera angles. 
TOP LEFT: ONLY the pictured compact chunky plasma pistol exactly as held on viewer left, diagonally pointing DOWN LEFT, blocky dark muzzle with black bore in lower left, short grip extending to right, two vivid lime green capsule segments along the barrel and three lime green side slots. Reconstruct the hidden grip, NO hand or arm.
TOP CENTER: ONLY the exact original tall six sided angular shield viewed frontally, pointed top and pointed bottom, dark gunmetal faceted face, broad antique gold beveled rim, six gold rivets, one bold acid green downward V chevron inset across face. Faithful to reference. 
TOP RIGHT: only the hidden back harness, compact dark steel mechanical backpack with simple brass clasps, symmetrical thick black curved connector hoses coming out on both sides that link the two turbines. No turbines in this cell, no visible green lights. It will sit behind the helmet.
BOTTOM LEFT: only viewer-left thruster pod from above the shoulder in the reference: squat domed dark cylinder, two horizontal brass bands around slotted vertical vents, small dark nozzle centered below. NO FLAMES.
BOTTOM CENTER: only matching viewer-right thruster pod, same shape and size, no flames. 
BOTTOM RIGHT: only a single narrow downward jet of amber orange flame with a yellow-white hot center like the exhaust in the original, flat on top and tapering to bottom tip. NO engine here.
One item per cell. No text, no labels, no grid or panels, no background scene, no shadows, no human body, cloak, helmet, hands or arms. Do not include the character itself. Match the source sprite pixel art faithfully.

### Lõi · tham chiếu core_chest.png và core_shoulder.png

Create a supplementary sprite atlas using the two supplied original pixel art cores as exact references. A single square transparent PNG with exactly FOUR isolated items in a strict 2 columns by 2 rows grid with a transparent gap. All four icons centered in their own equal square quadrant with generous margin, no cutoffs. The two on left are the identical brass octagonal chest socket of image 1. The two on right are the identical upright point-top hexagonal shoulder socket of image 2. Preserve their original beveled brass frame, black outline, camera, pixel art and geometry exactly. Top row: both gems are overcharged, white hot center, bright yellow orange and a red edge INSIDE the brass. Bottom row: both gems still acid green, damaged by a bold dark branching lightning-shaped fissure across the crystal, rim intact. NO sparks or glow outside these items. Completely clean transparent background, no grid drawn, no backdrop, no labels, NO text, no numbers and no characters.
