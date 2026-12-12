export const REGULAR_SYMBOLS = [
  { id: 'h', name: 'Ngang', label: '—', minWave: 1, color: '#64b5f6' },
  { id: 'v', name: 'Dọc', label: '|', minWave: 1, color: '#81c784' },
  { id: 'V', name: 'Chữ V', label: 'V', minWave: 1, color: '#ffb74d' },
  { id: 'caret', name: 'Dấu mũ', label: '^', minWave: 1, color: '#f06292' },
  { id: 'gt', name: 'Mũi tên phải', label: '>', minWave: 2, color: '#4dd0e1' },
  { id: 'lt', name: 'Mũi tên trái', label: '<', minWave: 2, color: '#aed581' },
  { id: 'Z', name: 'Chữ Z', label: 'Z', minWave: 2, color: '#ba68c8' },
  { id: 'O', name: 'Vòng tròn', label: 'O', minWave: 3, color: '#ffd54f' }
];

export const TRAP_SYMBOL = {
  id: 'L',
  name: 'Bẫy Đầu Lâu',
  label: 'L',
  color: '#ff4d6d'
};

export const SPELLS = [
  // CÔNG PHÁ (5)
  { id: 'lightning', name: 'Lightning', sym: '⚡', group: 'Công phá', mana: 60, cd: 10, color: '#ffe066', desc: 'Giật sét quét sạch địch, mở rương & bình thuốc.' },
  { id: 'dragon', name: 'Dragon', sym: 'W', group: 'Công phá', mana: 55, cd: 9, color: '#ff7043', desc: 'Rồng pixel bay ngang thiêu rụi địch & phá rương.' },
  { id: 'nuke', name: 'Balloon Nuke', sym: 'N', group: 'Công phá', mana: 65, cd: 11, color: '#ff5252', desc: 'Nổ sạch bóng hiện tại + bắn cầu lửa lên trời.' },
  { id: 'gunhat', name: 'Gun Hat', sym: '△', group: 'Công phá', mana: 45, cd: 9, color: '#ab87ff', desc: 'Mũ pháp sư tự bắn đạn phép liên tục trong 6 giây.' },
  { id: 'meteor', name: 'Meteor', sym: '★', group: 'Công phá', mana: 65, cd: 12, color: '#ff924c', desc: 'Gọi 9 thiên thạch nổ lan Hệ Hỏa & sát thương Boss.' },
  // KHỐNG CHẾ (4)
  { id: 'hourglass', name: 'Hourglass', sym: '@', group: 'Khống chế', mana: 40, cd: 8, color: '#4dd0e1', desc: 'Làm chậm thời gian 65% trong 5 giây.' },
  { id: 'frog', name: 'Frog', sym: 'Ω', group: 'Khống chế', mana: 55, cd: 10, color: '#70e070', desc: 'Biến toàn bộ địch thường thành ếch bay lên trời.' },
  { id: 'blackhole', name: 'Black Hole', sym: '∞', group: 'Khống chế', mana: 65, cd: 12, color: '#c77dff', desc: 'Hút gom toàn bộ địch vào hố đen 4s rồi phát nổ.' },
  { id: 'blizzard', name: 'Blizzard', sym: 'M', group: 'Khống chế', mana: 50, cd: 10, color: '#80e5ff', desc: 'Đóng băng địch 4s; phá 1 bóng băng vỡ dây chuyền.' },
  // PHÒNG THỦ (3)
  { id: 'fire', name: 'Fire Wall', sym: '♥', group: 'Phòng thủ', mana: 40, cd: 9, color: '#ff6b4a', desc: 'Tạo tường lửa chân tháp chặn 1 địch chạm đất.' },
  { id: 'tornado', name: 'Tornado', sym: 'α', group: 'Phòng thủ', mana: 45, cd: 9, color: '#a5f3fc', desc: 'Hất tung địch lên đỉnh, phá 1 bóng & thổi tan mây Boss.' },
  { id: 'barrier', name: 'Barrier', sym: 'Σ', group: 'Phòng thủ', mana: 50, cd: 11, color: '#60a5fa', desc: 'Dựng khiên giữa trời 7s hất ngược địch & vỡ 1 bóng.' },
  // KINH TẾ / COMBO (3)
  { id: 'unicorn', name: 'Unicorn', sym: 'ℓ', group: 'Kinh tế', mana: 40, cd: 10, color: '#f472b6', desc: 'Vạch cầu vồng 8s: hạ địch phía trên nhận x2 điểm & vàng.' },
  { id: 'illusion', name: 'Illusion', sym: 'S', group: 'Kinh tế', mana: 45, cd: 10, color: '#e879f9', desc: 'Biến toàn bộ bóng phức tạp thành nét ngang (—) trong 5s.' },
  { id: 'midas', name: 'Midas Touch', sym: '3', group: 'Kinh tế', mana: 55, cd: 13, color: '#facc15', desc: 'Mưa vàng + x2 Mana trong 6s và thả thêm 2 Rương báu.' }
];

export const WIZARDS = [
  { id: 'apprentice', name: 'Tập Sự', cost: 0, hp: 3, palette: { robe: '#3b73d1', hat: '#2552a3', trim: '#f0b858' }, desc: '3 tim, chỉ số cân bằng.' },
  { id: 'pyro', name: 'Hỏa Pháp Sư', cost: 300, hp: 3, palette: { robe: '#c94a38', hat: '#8f291c', trim: '#ffd166' }, desc: 'Mỗi Wave có sẵn Tường Lửa, tăng tỷ lệ thẻ Hỏa.' },
  { id: 'chrono', name: 'Thời Gian', cost: 500, hp: 3, palette: { robe: '#2c8a9e', hat: '#1a5a6b', trim: '#9be7f5' }, desc: 'Địch rơi chậm hơn 15%, tốc độ hồi Mana -20%.' },
  { id: 'chaos', name: 'Hỗn Loạn', cost: 800, hp: 3, palette: { robe: '#7a3eb8', hat: '#4d227a', trim: '#ff7eb6' }, desc: 'Mỗi 10 giây tự động tung 1 phép ngẫu nhiên miễn phí.' }
];

export const CARDS = [
  // LÔI
  { id: 'chain_bolt', name: 'Tia Sét Dây Chuyền', cat: 'lightning', tag: 'Lôi', desc: 'Phá 1 bóng có 30% giật sét phá thêm 1 bóng khác.' },
  { id: 'storm_surge', name: 'Bão Lôi Ưu Tiên', cat: 'lightning', tag: 'Lôi+', req: 'chain_bolt', desc: 'Tia sét nhảy tối đa 3 bóng và ưu tiên địch thấp nhất.' },
  // BĂNG
  { id: 'frost_nova', name: 'Sương Giá Lan Tỏa', cat: 'ice', tag: 'Băng', desc: 'Phá bóng tỏa sương làm chậm địch lân cận 30%.' },
  { id: 'shatter_ice', name: 'Mảnh Băng Vỡ Vụn', cat: 'ice', tag: 'Băng+', req: 'frost_nova', desc: 'Địch đang bị làm chậm vỡ bóng sẽ nổ mảnh băng sang bóng kế.' },
  // HỎA
  { id: 'ember_fall', name: 'Hỏa Táng Rơi Tự Do', cat: 'fire', tag: 'Hỏa', desc: 'Địch rơi chạm đất phát nổ đốt cháy 1 bóng gần nhất.' },
  { id: 'inferno_ground', name: 'Biển Lửa Tàn Tro', cat: 'fire', tag: 'Hỏa+', req: 'ember_fall', desc: 'Đốt tối đa 3 bóng và để lại vệt lửa dưới đất trong 3s.' },
  // MỰC / PHÁP SƯ
  { id: 'swift_pulse', name: 'Nét Vẽ Chí Mạng', cat: 'ink', tag: 'Mực', desc: 'Vẽ cực nhanh (< 0.35s) tạo sóng đẩy lùi nhẹ toàn địch.' },
  { id: 'double_ink', name: 'Bút Lông Nhân Đôi', cat: 'ink', tag: 'Mực', desc: '1 nét vẽ tính 2 lần sát thương (phá tức thì Bóng Băng).' },
  { id: 'combo_ward', name: 'Bảo Hộ Chuỗi', cat: 'ink', tag: 'Mực', desc: 'Vẽ trượt 1 lần không bị đứt chuỗi Combo.' },
  { id: 'flame_streak', name: 'Tự Hồi Tường Lửa', cat: 'ink', tag: 'Mực', desc: 'Phá 30 bóng liên tiếp không trượt sẽ tự dựng Tường Lửa.' },
  // ĐÁNH ĐỔI
  { id: 'dark_pact', name: 'Giao Kèo Bóng Tối', cat: 'risk', tag: 'Đánh đổi', desc: 'Xóa vĩnh viễn Z và O khỏi ván chơi, nhưng địch +1 bóng.' },
  { id: 'glass_cannon', name: 'Khô Máu', cat: 'risk', tag: 'Đánh đổi', desc: 'Máu tối đa còn 1 tim; mọi nét chuẩn có 50% đẩy lùi toàn màn.' }
];

export const RELICS = [
  { id: 'broken_hourglass', icon: '⏳', name: 'Đồng Hồ Cát Vỡ', desc: 'Tự làm chậm 3s khi địch rơi qua 80% chiều cao (CD 20s).' },
  { id: 'kaleidoscope', icon: '🔮', name: 'Kính Vạn Hoa', desc: 'Mỗi 15 bóng vỡ, mọi ký hiệu khó tự biến thành — hoặc | trong 4s.' },
  { id: 'greedy_quill', icon: '🪶', name: 'Bút Lông Tham Lam', desc: 'x2 vàng từ Rương báu, nhưng tốc độ rơi kẻ địch +15%.' },
  { id: 'magic_magnet', icon: '🧲', name: 'Nam Châm Ma Thuật', desc: 'Hút các quả bóng có cùng ký hiệu xích lại gần nhau.' }
];

export const ENCHANTS = [
  { id: 'mana', name: 'Tụ Ma Lực', desc: 'Mỗi lần vẽ ký hiệu này hồi ngay +15% Mana.' },
  { id: 'zap', name: 'Dẫn Sét', desc: 'Mỗi lần vẽ ký hiệu này bắn thêm 1 tia sét phụ.' },
  { id: 'slow', name: 'Hàn Khí', desc: 'Mỗi lần vẽ ký hiệu này làm chậm toàn địch 1.5s.' }
];

export const DEFAULT_SETTINGS = {
  sfx: true,
  haptics: true,
  drawSlowMo: true,
  cheats: {
    noCooldown: false,
    freeCastAll: false,
    godMode: false,
    timeScale: 1.0
  }
};