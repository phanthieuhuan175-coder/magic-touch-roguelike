# Purifier MK-I · 2B

Ảnh tham chiếu ở `../reference/purifier_mk1_reference.png`. Atlas PNG 1448×1086 gồm 4 cột × 3 hàng. Mỗi PNG riêng giữ nguyên cả ô 362×362, kể cả lề trong suốt. Trái và phải theo phía người xem. Hai vai dùng chung core_shoulder.png.

## Ghép bằng js/animation.js

Nạp atlas thành đối tượng Image và đọc purifier_rig.json thành rig. Đoạn mẫu bên dưới dùng CharacterAnimation của game. Mỗi bộ phận dùng một khung tĩnh. Đặt scaleX, scaleY lên nút của tư thế sau bind. Không nhân lại hệ số của cha.

```js
const parts = [{ id: 'root' }, ...rig.parts.map(p => ({
  ...p, clips: { idle: { image, first: p.first, columns: rig.columns,
    width: rig.width, height: rig.height, count: 1, fps: 1 } }
})), ...rig.sockets];
const { pose } = game.animation.bind(actor, { parts });
for (const p of rig.parts) {
  const node = pose.get(p.id);
  node.scaleX = p.scaleX;
  node.scaleY = p.scaleY;
}
// Mỗi khung hình, cập nhật góc các khớp trước khi gọi hai hàm này.
positionPose(pose, actor.x, actor.y, 82 / rig.designHeight);
drawPose(ctx, pose);
```

Ảnh assembly_preview.png dùng khung thiết kế cao 416 px bên trái, 82 và 164 px bên phải. Điểm nắm tay là vị trí dự kiến cho bước 2C. Chưa có súng, khiên, động cơ hay logic chiến đấu. Các phần cánh tay và chân là khối liền. Khớp vai và hông xoay được, chưa có khớp khuỷu hoặc đầu gối độc lập.

## Prompt đã dùng với công cụ tạo ảnh tích hợp

Turn the provided original Purifier MK-I character reference into a production 2D cutout puppet sprite atlas for Arcane Touch. Make ONE LANDSCAPE 4:3 transparent PNG of exactly 12 completely SEPARATE isolated game sprites arranged in 4 equal columns and 3 equal rows. There must be generous clear transparent gutters and margins. Each part fully contained, centered in its own invisible square cell, never touching any other part. No text or grid lines. All parts viewed from the front, orthographic, oriented upright as they would attach, exactly matching the attached reference pixel art style and equipment. Preserve the same dark gunmetal with cool lavender-silver highlights, heavy near-black outlines, amber brass edging, red visor, lime power cells. Nearest neighbor pixel art, crisp deliberate pixel clusters. No human skin, no injuries, all mechanical. 
Row 1 from left: 1 helmet alone with gold crest and red T visor. 2 isolated frontal armored chest and belt ONLY with one EMPTY BLACK octagonal brass socket on sternum, no arms or head, no shoulder pads, no hips, no cloak. 3 single broad wine red cape seen from front behind character, tattered lower hem and split at bottom, continuous red fabric across top, no body. 4 red short front loincloth tabard with gold edging and pointed bottom.
Row 2 from left: 1 viewer-left pauldron alone with empty black hexagonal brass socket, 2 viewer-right mirrored pauldron with empty black hexagonal socket, 3 viewer-left entire armored arm from round shoulder joint down to closed gauntlet no pauldron, 4 viewer-right mirrored entire armored arm with closed gauntlet no pauldron. Both fists hanging downwards. No gun, no shield.
Row 3 from left: 1 viewer-left full single plated leg from hip through knee to complete boot, 2 viewer-right mirrored full single plated leg from hip through knee to complete boot. 3 a single glowing acid green octagonal chest crystal with brass rim. 4 a single glowing acid green hexagonal shoulder crystal with brass rim. All isolated. 
This is a parts sheet, NOT an assembled character. Use entire canvas. True transparent background. No pedestals, no scenery, no cast shadows, no turbines, no special effects, no labels.
