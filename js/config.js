export const BALANCE = {
  knightH: 54,        // Chiều cao lính thường (tăng từ 36 -> 54)
  eliteH: 64,         // Chiều cao Lính Tinh Anh
  itemH: 30,          // Rương & Bình thuốc
  bossH: 82,          // Chiều cao Boss
  wizardH: 76,        // Chiều cao Pháp sư
  dragonHeadH: 72,    // Chiều cao đầu Rồng
  bossBaseSpeed: 15,  // Tốc độ rơi Boss (tăng từ 8 -> 15)
  bossPushback: 62,   // Lực đẩy lùi Boss khi trúng 1 chuỗi niệm chú
  // Hệ thống Thanh Nộ & Hán tự
  ragePopBase: 2.2,       // % Nộ cơ bản mỗi bóng vỡ
  rageComboScale: 0.12,   // Hệ số cộng thêm theo chuỗi Combo
  rageHurtGain: 20,       // % Nộ cộng thẳng khi lâu đài mất máu
  rageSlowDuration: 5.0,  // Thời gian Slow-mo thực (giây) để viết 2 chữ Hán
  rageSlowScale: 0.14,    // Tốc độ thế giới trong lúc bật Nộ (14%)
  rageRefundFail: 35      // % Nộ hoàn lại nếu hết giờ mà chưa ghép xong 2 chữ
};

export const RAGE_KANJI = [
  { id: 'fire', char: '火', name: 'Hỏa', color: '#ff6b4a' },
  { id: 'wood', char: '木', name: 'Mộc', color: '#4ade80' },
  { id: 'sun', char: '日', name: 'Nhật', color: '#facc15' },
  { id: 'king', char: '王', name: 'Vương', color: '#c084fc' },
  { id: 'mountain', char: '山', name: 'Sơn', color: '#60a5fa' }
];

// 10 Tuyệt Kỹ không phân biệt thứ tự (key sắp xếp alphabet theo id 2 chữ)
export const ULTIMATE_COMBOS = {
  'fire+wood': {
    id: 'jhin_stage',
    pair: ['fire', 'wood'],
    name: 'Sân Khấu Tử Thần',
    shortName: 'Sân Khấu',
    color: '#e879f9',
    desc: 'Khép rèm sân khấu, mở 4 phát vuốt ngắm bắn xuyên 4 bóng mỗi phát; phát thứ 4 bung Hoa Lửa Tím nổ lan toàn vùng.'
  },
  'fire+sun': {
    id: 'solar_flare',
    pair: ['fire', 'sun'],
    name: 'Thái Dương Hủy Diệt',
    shortName: 'Thái Dương',
    color: '#fb923c',
    desc: 'Triệu hồi mặt trời thu nhỏ rơi từ đỉnh trời thiêu rụi mọi bóng chạm hào quang; chạm đất phát nổ đẩy lùi toàn bộ quái.'
  },
  'fire+king': {
    id: 'malevolent_shrine',
    pair: ['fire', 'king'],
    name: 'Phục Ma Hỏa Ngục',
    shortName: 'Hỏa Ngục',
    color: '#ef4444',
    desc: 'Mở Lãnh Địa đỏ rực 4s: mưa trảm lửa xẹt chéo cắt nát bóng thường, phá giáp tức thì Bóng Băng và ngắt niệm chú Boss.'
  },
  'fire+mountain': {
    id: 'volcano_eruption',
    pair: ['fire', 'mountain'],
    name: 'Hỏa Sơn Phun Trào',
    shortName: 'Hỏa Sơn',
    color: '#f97316',
    desc: 'Núi lửa trồi lên từ tường thành, phun cột dung nham & 14 đá nóng bay lên rồi rơi xuống đập tan quái từ cả 2 chiều.'
  },
  'sun+wood': {
    id: 'deep_forest',
    pair: ['wood', 'sun'],
    name: 'Thụ Giới Giáng Đản',
    shortName: 'Thụ Giới',
    color: '#84cc16',
    desc: 'Dây leo ánh sáng trói cứng toàn bộ quái 4.5s; nở hoa mặt trời chuyển hóa số bóng phá được thành Vàng và hồi Máu/Khiên.'
  },
  'king+wood': {
    id: 'senbonzakura',
    pair: ['wood', 'king'],
    name: 'Thiên Bản Anh',
    shortName: 'Thiên Bản Anh',
    color: '#f472b6',
    desc: 'Bão nghìn cánh hoa hồng-vàng tự truy đuổi gọt sạch bóng trên từng con quái và khắc chế cứng Bóng Tắc Kè.'
  },
  'mountain+wood': {
    id: 'ancient_golem',
    pair: ['wood', 'mountain'],
    name: 'Cổ Thụ Hộ Thành',
    shortName: 'Cổ Thụ',
    color: '#22c55e',
    desc: 'Triệu hồi Golem Cổ Thụ 6s chắn trước tường thành, tự đấm bay quái ngược lên trời và xóa sạch Bóng Bẫy L.'
  },
  'king+sun': {
    id: 'gate_of_babylon',
    pair: ['sun', 'king'],
    name: 'Vương Khố Quang Tiễn',
    shortName: 'Quang Tiễn',
    color: '#fde047',
    desc: 'Mở 7 cổng không gian vàng bắn 2 đợt 7 mũi tên ánh sáng hình quạt, đóng băng địch 4s và thổi bay sạch Mây Mù / Hỏa Mù.'
  },
  'mountain+sun': {
    id: 'eclipse_gravity',
    pair: ['sun', 'mountain'],
    name: 'Nhật Thực Trọng Lực',
    shortName: 'Nhật Thực',
    color: '#a855f7',
    desc: 'Tạo lõi nhật thực đen-vàng hút gom toàn bộ quái và bóng thành một khối cầu rồi nén nổ tan xác.'
  },
  'king+mountain': {
    id: 'planet_befall',
    pair: ['king', 'mountain'],
    name: 'Thiên Tinh Hóa Thạch',
    shortName: 'Hóa Thạch',
    color: '#eab308',
    desc: 'Giáng thiên thạch Hoàng Kim hóa đá toàn màn hình 5s. Mọi quái bị hóa đá chỉ cần vẽ 1 nét bất kỳ là vỡ vụn cả chùm bóng.'
  }
};

export function getUltimateCombo(idA, idB) {
  if (!idA || !idB || idA === idB) return null;
  const key = [idA, idB].sort().join('+');
  return ULTIMATE_COMBOS[key] || null;
}

export const BACKGROUNDS = [
  { id: 'auto', name: 'Mặc định (Đổi theo Wave)', file: null },
  { id: 'eclipse', name: 'Nhật Thực (Eclipse)', file: 'bg_eclipse' },
  { id: 'bloodmoon', name: 'Nguyệt Thực (Blood Moon)', file: 'bg_bloodmoon' },
  { id: 'california', name: 'Hoàng Hôn Tím California', file: 'bg_california' },
  { id: 'doomsday', name: 'Tận Thế (Doomsday)', file: 'bg_doomsday' }
];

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
  { id: 'dragon', name: 'Dragon', sym: 'W', group: 'Công phá', mana: 55, cd: 9, color: '#ff7043', desc: 'Lướt tay dẫn rồng trong 5 giây, nhấc tay để rồng tự săn. Có thể chọn bay 3 lượt trong Cài đặt.' },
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

// 38 THẺ NÂNG CẤP (6 HỆ • PHÂN ĐỘ HIẾM • CỘNG DỒN CẤP • GỒM HỆ NỘ)
export const CARDS = [
  // HỆ LÔI (6)
  { id: 'chain_bolt', name: 'Tia Sét Dây Chuyền', cat: 'lightning', tag: 'Lôi', rarity: 'common', maxStack: 3, desc: 'Phá bóng có +25% mỗi cấp giật sét sang 1 bóng khác.' },
  { id: 'storm_surge', name: 'Bão Lôi Ưu Tiên', cat: 'lightning', tag: 'Lôi+', rarity: 'rare', req: 'chain_bolt', maxStack: 1, desc: 'Tia sét nhảy tối đa 3 bóng và ưu tiên kẻ địch thấp nhất.' },
  { id: 'static_charge', name: 'Tĩnh Điện Tích Tụ', cat: 'lightning', tag: 'Lôi', rarity: 'common', maxStack: 2, desc: 'Cứ mỗi 5 nét vẽ chuẩn (Cấp 2: 4 nét) tự giật sét 1 bóng.' },
  { id: 'overload', name: 'Quá Tải Ma Lực', cat: 'lightning', tag: 'Lôi', rarity: 'rare', maxStack: 2, desc: 'Tung phép bất kỳ hồi ngay +15 Mana mỗi cấp.' },
  { id: 'thunder_retaliate', name: 'Lôi Phạt Phản Đòn', cat: 'lightning', tag: 'Lôi', rarity: 'rare', maxStack: 1, desc: 'Khi lâu đài mất tim, giật sét phá 50% bóng trên màn hình.' },
  { id: 'arc_mastery', name: 'Thiên Lôi Phá Giáp', cat: 'lightning', tag: 'Lôi★', rarity: 'legendary', req: 'chain_bolt', maxStack: 1, desc: 'Sét dây chuyền gây 2 sát thương (phá tức thì Bóng Băng).' },

  // HỆ BĂNG (6)
  { id: 'frost_nova', name: 'Sương Giá Lan Tỏa', cat: 'ice', tag: 'Băng', rarity: 'common', maxStack: 2, desc: 'Phá bóng tỏa sương làm chậm địch xung quanh (35%/45%).' },
  { id: 'shatter_ice', name: 'Mảnh Băng Vỡ Vụn', cat: 'ice', tag: 'Băng+', rarity: 'rare', req: 'frost_nova', maxStack: 1, desc: 'Địch đang bị làm chậm vỡ bóng sẽ nổ mảnh băng sang bóng kế.' },
  { id: 'cryo_counter', name: 'Hàn Băng Hộ Tháp', cat: 'ice', tag: 'Băng', rarity: 'rare', maxStack: 1, desc: 'Khi mất tim, đóng băng cứng toàn bộ kẻ địch trong 4 giây.' },
  { id: 'brittle_freeze', name: 'Vỡ Giòn Liên Hoàn', cat: 'ice', tag: 'Băng★', rarity: 'legendary', req: 'shatter_ice', maxStack: 1, desc: 'Bóng đang đóng băng vỡ sẽ nổ mảnh băng lan 2 lần liên tiếp.' },
  { id: 'bitter_wind', name: 'Hàn Phong Bất Tận', cat: 'ice', tag: 'Băng', rarity: 'common', maxStack: 2, desc: 'Tăng +35% mỗi cấp thời gian làm chậm & đóng băng.' },
  { id: 'permafrost', name: 'Băng Giá Đầu Trận', cat: 'ice', tag: 'Băng', rarity: 'rare', maxStack: 1, desc: 'Kẻ địch mới xuất hiện có 30% bị làm chậm sẵn trong 4 giây.' },

  // HỆ HỎA (7)
  { id: 'ember_fall', name: 'Hỏa Táng Rơi Tự Do', cat: 'fire', tag: 'Hỏa', rarity: 'common', maxStack: 2, desc: 'Địch rơi chạm đất phát nổ đốt cháy +1 bóng mỗi cấp.' },
  { id: 'inferno_ground', name: 'Biển Lửa Tàn Tro', cat: 'fire', tag: 'Hỏa+', rarity: 'rare', req: 'ember_fall', maxStack: 1, desc: 'Đốt tối đa 3 bóng và để lại vệt lửa dưới đất trong 3.5 giây.' },
  { id: 'tinder_spark', name: 'Mồi Lửa Ngầm', cat: 'fire', tag: 'Hỏa', rarity: 'common', maxStack: 3, desc: 'Bóng thường có +10% mỗi cấp biến thành Bóng Bom.' },
  { id: 'phoenix_rebirth', name: 'Phượng Hoàng Tái Sinh', cat: 'fire', tag: 'Hỏa★', rarity: 'legendary', maxStack: 1, desc: 'Hồi sinh 1 lần với 2 tim và thiêu sạch màn hình khi cạn máu.' },
  { id: 'burning_heart', name: 'Nhiệt Huyết Bùng Cháy', cat: 'fire', tag: 'Hỏa', rarity: 'rare', maxStack: 2, desc: 'Mỗi tim đã mất giúp tăng +20% điểm & Mana nhận được mỗi cấp.' },
  { id: 'pyro_wall', name: 'Bức Tường Địa Ngục', cat: 'fire', tag: 'Hỏa', rarity: 'common', maxStack: 2, desc: 'Đầu mỗi Wave tự dựng sẵn +1 lớp Tường Lửa mỗi cấp.' },
  { id: 'battle_frenzy', name: 'Chiến Ý Sục Sôi', cat: 'fire', tag: 'Hỏa/Nộ', rarity: 'rare', maxStack: 2, desc: 'Tăng +30% mỗi cấp tốc độ tích Thanh Nộ khi phá bóng.' },

  // HỆ GIÓ / TRỌNG LỰC (6)
  { id: 'headwind', name: 'Gió Ngược Tầng Thấp', cat: 'wind', tag: 'Gió', rarity: 'common', maxStack: 2, desc: 'Địch rơi chậm hơn 20% mỗi cấp khi xuống nửa dưới màn hình.' },
  { id: 'mini_singularity', name: 'Hố Đen Mini', cat: 'wind', tag: 'Gió', rarity: 'rare', maxStack: 1, desc: 'Khi Combo từ 5 trở lên, nhẹ nhàng hút gom kẻ địch về giữa.' },
  { id: 'heavy_impact', name: 'Trọng Kích Địa Chấn', cat: 'wind', tag: 'Gió', rarity: 'common', maxStack: 2, desc: 'Địch rơi chạm đất tạo sóng xung kích đẩy lùi địch khác lên.' },
  { id: 'swift_pulse', name: 'Nét Vẽ Chí Mạng', cat: 'wind', tag: 'Gió', rarity: 'common', maxStack: 2, desc: 'Vẽ cực nhanh (< 0.35s) tạo sóng đẩy lùi nhẹ toàn bộ địch.' },
  { id: 'updraft', name: 'Luồng Khí Bốc Lên', cat: 'wind', tag: 'Gió', rarity: 'rare', maxStack: 1, desc: 'Cứ mỗi 12 giây thổi luồng gió hất toàn bộ địch lên 45px.' },
  { id: 'dragon_fury', name: 'Long Hồn Thức Tỉnh', cat: 'wind', tag: 'Gió★', rarity: 'legendary', maxStack: 1, desc: 'Rồng dài hơn, lượn lâu hơn và gây gấp đôi sát thương Boss.' },

  // HỆ MỰC / PHÉP THUẬT / KINH TẾ (9)
  { id: 'double_ink', name: 'Bút Lông Nhân Đôi', cat: 'arcane', tag: 'Mực', rarity: 'rare', maxStack: 1, desc: '1 nét vẽ tính 2 lần sát thương (phá tức thì Bóng Băng).' },
  { id: 'combo_ward', name: 'Bảo Hộ Chuỗi', cat: 'arcane', tag: 'Mực', rarity: 'common', maxStack: 1, desc: 'Vẽ trượt 1 lần không bị đứt chuỗi Combo.' },
  { id: 'flame_streak', name: 'Tự Hồi Tường Lửa', cat: 'arcane', tag: 'Mực', rarity: 'rare', maxStack: 1, desc: 'Phá 25 bóng liên tiếp không trượt sẽ tự dựng Tường Lửa.' },
  { id: 'spell_echo', name: 'Vang Vọng Cổ Ngữ', cat: 'arcane', tag: 'Phép★', rarity: 'legendary', maxStack: 1, desc: '25% cơ hội phép vừa vẽ tự kích hoạt thêm 1 lần nữa sau 1.1s.' },
  { id: 'archmage', name: 'Ma Đạo Sư Tinh Thông', cat: 'arcane', tag: 'Phép', rarity: 'common', maxStack: 2, desc: 'Giảm 15% mỗi cấp lượng Mana tiêu hao của mọi phép thuật.' },
  { id: 'black_market', name: 'Thẻ Chợ Đen', cat: 'arcane', tag: 'Kinh tế', rarity: 'common', maxStack: 1, desc: 'Giảm 30% giá Cửa Hàng & giảm 50% phí Đổi Thẻ (Reroll).' },
  { id: 'chest_tax', name: 'Thuế Kho Báu', cat: 'arcane', tag: 'Kinh tế', rarity: 'rare', maxStack: 1, desc: 'Rương báu tự động mở lấy vàng sau 2.5 giây mà không cần vẽ.' },
  { id: 'mana_fountain', name: 'Suối Nguồn Ma Pháp', cat: 'arcane', tag: 'Phép', rarity: 'common', maxStack: 2, desc: 'Bình thuốc hồi thêm +25 Mana mỗi cấp và giảm thêm 3s hồi chiêu.' },
  { id: 'kanji_insight', name: 'Ngũ Hành Thông Thiên', cat: 'arcane', tag: 'Mực/Nộ★', rarity: 'legendary', maxStack: 1, desc: 'Bật Nộ hiện 4/5 Hán tự (thay vì 3) và hoàn ngay +15% Nộ sau khi tung Tuyệt Kỹ.' },

  // NGUYỀN RỦA / ĐÁNH ĐỔI (4)
  { id: 'dark_pact', name: 'Giao Kèo Bóng Tối', cat: 'risk', tag: 'Đánh đổi', rarity: 'rare', maxStack: 1, desc: 'Xóa vĩnh viễn Z và O khỏi ván chơi, nhưng địch +1 bóng.' },
  { id: 'glass_cannon', name: 'Khô Máu Huyền Thoại', cat: 'risk', tag: 'Đánh đổi★', rarity: 'legendary', maxStack: 1, desc: 'Máu tối đa còn 1 tim; 50% đẩy lùi toàn màn mỗi nét chuẩn & x1.5 điểm.' },
  { id: 'demon_deal', name: 'Thỏa Thuận Ác Quỷ', cat: 'risk', tag: 'Đánh đổi', rarity: 'rare', maxStack: 1, desc: 'Xóa sạch Bóng Bẫy Đầu Lâu khỏi ván, nhưng tốc độ địch +18%.' },
  { id: 'tower_guard', name: 'Cận Vệ Pháo Đài', cat: 'risk', tag: 'Đánh đổi', rarity: 'common', maxStack: 2, desc: 'Tăng +1 tim tối đa & hồi ngay 1 tim, nhưng giảm 20% vàng nhận được.' }
];

// 18 CỔ VẬT HIẾM (GỒM 2 CỔ VẬT HỆ NỘ)
export const RELICS = [
  { id: 'broken_hourglass', icon: '⏳', name: 'Đồng Hồ Cát Vỡ', desc: 'Tự làm chậm 3s khi địch rơi qua 80% chiều cao (CD 20s).' },
  { id: 'kaleidoscope', icon: '🔮', name: 'Kính Vạn Hoa', desc: 'Mỗi 15 bóng vỡ, mọi ký hiệu khó tự biến thành — hoặc | trong 4s.' },
  { id: 'greedy_quill', icon: '🪶', name: 'Bút Lông Tham Lam', desc: 'x2 vàng từ Rương báu, nhưng tốc độ rơi kẻ địch +15%.' },
  { id: 'magic_magnet', icon: '🧲', name: 'Nam Châm Ma Thuật', desc: 'Hút các quả bóng có cùng ký hiệu xích lại gần nhau.' },
  { id: 'forbidden_tome', icon: '📕', name: 'Sách Cấm Cổ Đại', desc: 'Mở khóa thêm ô trang bị Phép thứ 4 ngay lập tức.' },
  { id: 'amulet_ward', icon: '🧿', name: 'Bùa Hộ Mệnh', desc: 'Miễn nhiễm Bẫy Đầu Lâu — vẽ trúng L sẽ phá luôn nó không bị choáng.' },
  { id: 'loaded_dice', icon: '🎲', name: 'Xúc Xắc Bịp', desc: 'Miễn phí 1 lần Đổi lại (Reroll) ở mỗi bảng chọn thẻ.' },
  { id: 'soul_ring', icon: '💍', name: 'Nhẫn Hút Hồn', desc: 'Phá đủ 40 bóng sẽ hồi 1 tim (tối đa 1 lần mỗi 2 Wave).' },
  { id: 'golden_pouch', icon: '💰', name: 'Túi Vàng Không Đáy', desc: 'Qua mỗi Wave nhận thêm 15% tiền lãi (tối đa +150🪙).' },
  { id: 'mana_stone', icon: '💎', name: 'Đá Ma Thuật', desc: 'Tự động hồi 3 Mana mỗi giây trong suốt trận đấu.' },
  { id: 'rune_lens', icon: '🔍', name: 'Kính Lúp Cổ Ngữ', desc: 'Bóng Tắc Kè đổi ký hiệu chậm gấp đôi (5 giây mới đổi).' },
  { id: 'mirror_shard', icon: '🪞', name: 'Gương Phản Chiếu', desc: 'Ký hiệu cuối trong chuỗi niệm chú của Boss luôn biến thành nét ngang —.' },
  { id: 'ancient_hat', icon: '🎩', name: 'Mũ Pháp Sư Cổ', desc: 'Đầu mỗi Wave tự động kích hoạt 1 phép ngẫu nhiên miễn phí.' },
  { id: 'pocket_watch', icon: '⏱️', name: 'Đồng Hồ Bỏ Túi', desc: 'Giảm 25% thời gian hồi chiêu (Cooldown) của mọi phép.' },
  { id: 'dragon_scale', icon: '🐉', name: 'Vảy Rồng Đỏ', desc: 'Mỗi kẻ địch bị hạ bằng phép Công phá rớt thêm +5 vàng.' },
  { id: 'wind_chime', icon: '🎐', name: 'Chuông Gió Cổ', desc: 'Boss rơi chậm hơn 20% và bị đẩy lùi thêm +15px mỗi khi trúng chuỗi.' },
  { id: 'rage_seal', icon: '🔥', name: 'Ấn Cuồng Nộ', desc: 'Vào Wave Boss tự động đầy 100% Nộ; đầu mỗi Wave thường nhận sẵn +20% Nộ.' },
  { id: 'blood_ink', icon: '🩸', name: 'Mực Huyết', desc: 'Tăng thời gian Slow-mo khi bật Nộ thêm +2 giây (7s) và hoàn 55% Nộ nếu hủy/hết giờ.' }
];

export const ENCHANTS = [
  { id: 'mana', name: 'Tụ Ma Lực', desc: 'Mỗi lần vẽ ký hiệu này hồi ngay +15% Mana.' },
  { id: 'zap', name: 'Dẫn Sét', desc: 'Mỗi lần vẽ ký hiệu này bắn thêm 1 tia sét phụ.' },
  { id: 'slow', name: 'Hàn Khí', desc: 'Mỗi lần vẽ ký hiệu này làm chậm toàn địch 1.5s.' }
];

// 6 SKILL CHO LÍNH TINH ANH (MỖI CON 1 SKILL)
export const ELITE_SKILLS = [
  { id: 'inflator', icon: '🎈', name: 'Bơm Bóng', color: '#f472b6', desc: 'Mỗi 4s tự bơm thêm 1 bóng mới.' },
  { id: 'berserk', icon: '⚡', name: 'Tăng Tốc', color: '#facc15', desc: 'Còn 1 bóng cuối sẽ rơi nhanh hơn 65%.' },
  { id: 'mana_leech', icon: '🟣', name: 'Hút Mana', color: '#c084fc', desc: 'Hút 4 Mana/giây từ Pháp sư.' },
  { id: 'scrambler', icon: '🌀', name: 'Đảo Ký Hiệu', color: '#38bdf8', desc: 'Vỡ 1 bóng sẽ đổi ký hiệu các bóng còn lại.' },
  { id: 'aegis', icon: '🛡', name: 'Hào Quang', color: '#60a5fa', desc: 'Miễn nhiễm sét nhảy & nổ lan thụ động.' },
  { id: 'smokescreen', icon: '🌫', name: 'Hỏa Mù', color: '#94a3b8', desc: 'Khi bị hạ sẽ tỏa mây che tầm nhìn 2.5s.' }
];

// 7 SKILL CHO BOSS (MỖI BOSS SỞ HỮU 3 SKILL)
export const BOSS_SKILLS = [
  { id: 'fog', icon: '☁', name: 'Mây Mù', color: '#a78bfa' },
  { id: 'summon', icon: '⚔', name: 'Triệu Hồi', color: '#fb923c' },
  { id: 'gravity', icon: '⬇', name: 'Bão Trọng Lực', color: '#e879f9' },
  { id: 'trap_rain', icon: '☠', name: 'Mưa Bẫy', color: '#ff4d6d' },
  { id: 'shuffle', icon: '🔀', name: 'Loạn Ký Hiệu', color: '#38bdf8' },
  { id: 'spell_lock', icon: '🔒', name: 'Khóa Phép', color: '#f43f5e' },
  { id: 'overload', icon: '⚡', name: 'Quá Tải Chuỗi', color: '#facc15' }
];

export const DEFAULT_SETTINGS = {
  sfx: true,
  haptics: true,
  drawSlowMo: true,
  background: 'auto',
  kanjiCommitDelay: 0.42, // Ngưỡng tự chốt Hán tự sau khi nhấc tay (giây)
  cheats: {
    noCooldown: false,
    freeCastAll: false,
    godMode: false,
    timeScale: 1.0
  }
};
