/**
 * BANG! Game Constants, Card Catalog Metadata, Characters & Role Definitions
 */

export const ROLES = {
  SHERIFF: 'Sheriff',
  DEPUTY: 'Deputy',
  OUTLAW: 'Outlaw',
  RENEGADE: 'Renegade',
};

export const ROLE_META = {
  [ROLES.SHERIFF]: {
    id: ROLES.SHERIFF,
    viName: 'Cảnh Sát Trưởng',
    enName: 'Sheriff',
    goal: 'Tiêu diệt toàn bộ Outlaw và Renegade.',
    color: '#d4a017',
    badgeBg: 'from-amber-700 to-yellow-900',
  },
  [ROLES.DEPUTY]: {
    id: ROLES.DEPUTY,
    viName: 'Phó Cảnh Sát',
    enName: 'Deputy',
    goal: 'Bảo vệ Cảnh sát trưởng và tiêu diệt hết Outlaw & Renegade.',
    color: '#3b82f6',
    badgeBg: 'from-sky-800 to-blue-950',
  },
  [ROLES.OUTLAW]: {
    id: ROLES.OUTLAW,
    viName: 'Kẻ Ngoài Vòng Pháp Luật',
    enName: 'Outlaw',
    goal: 'Hạ gục Cảnh sát trưởng!',
    color: '#dc2626',
    badgeBg: 'from-red-800 to-rose-950',
  },
  [ROLES.RENEGADE]: {
    id: ROLES.RENEGADE,
    viName: 'Kẻ Phản Bội',
    enName: 'Renegade',
    goal: 'Là người cuối cùng sống sót (hạ Sheriff sau cùng khi chỉ còn 2 người).',
    color: '#9333ea',
    badgeBg: 'from-purple-800 to-fuchsia-950',
  },
};

export const ROLE_DISTRIBUTIONS = {
  4: [ROLES.SHERIFF, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.RENEGADE],
  5: [ROLES.SHERIFF, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.DEPUTY, ROLES.RENEGADE],
  6: [ROLES.SHERIFF, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.DEPUTY, ROLES.RENEGADE],
  7: [ROLES.SHERIFF, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.OUTLAW, ROLES.DEPUTY, ROLES.DEPUTY, ROLES.RENEGADE],
};

export const SUITS = {
  HEARTS: 'Hearts ♥',
  DIAMONDS: 'Diamonds ♦',
  CLUBS: 'Clubs ♣',
  SPADES: 'Spades ♠',
};

export const SUIT_SYMBOLS = {
  [SUITS.HEARTS]: '♥',
  [SUITS.DIAMONDS]: '♦',
  [SUITS.CLUBS]: '♣',
  [SUITS.SPADES]: '♠',
};

export const isHearts = (card) => card?.suit === SUITS.HEARTS;
export const isDiamonds = (card) => card?.suit === SUITS.DIAMONDS;
export const isClubs = (card) => card?.suit === SUITS.CLUBS;
export const isSpades = (card) => card?.suit === SUITS.SPADES;
export const isRedSuit = (card) => isHearts(card) || isDiamonds(card);

const DYNAMITE_RANKS = new Set(['2', '3', '4', '5', '6', '7', '8', '9']);
export const isDynamiteExplosionCard = (card) =>
  isSpades(card) && DYNAMITE_RANKS.has(card?.rank);

export const CARD_NAMES = {
  BANG: 'Bang!',
  MISSED: 'Missed!',
  BEER: 'Beer',
  PANIC: 'Panic!',
  CAT_BALOU: 'Cat Balou',
  DUEL: 'Duel',
  INDIANS: 'Indians!',
  GENERAL_STORE: 'General Store',
  STAGECOACH: 'Stagecoach',
  GATLING: 'Gatling',
  SALOON: 'Saloon',
  WELLS_FARGO: 'Wells Fargo',
  VOLCANIC: 'Volcanic',
  SCHOFIELD: 'Schofield',
  REMINGTON: 'Remington',
  REV_CARABINE: 'Rev. Carabine',
  WINCHESTER: 'Winchester',
  BARREL: 'Barrel',
  MUSTANG: 'Mustang',
  SCOPE: 'Scope',
  JAIL: 'Jail',
  DYNAMITE: 'Dynamite',
};

export const WEAPON_RANGES = {
  [CARD_NAMES.VOLCANIC]: 1,
  [CARD_NAMES.SCHOFIELD]: 2,
  [CARD_NAMES.REMINGTON]: 3,
  [CARD_NAMES.REV_CARABINE]: 4,
  [CARD_NAMES.WINCHESTER]: 5,
};

export const CARD_META = {
  [CARD_NAMES.BANG]: {
    viName: 'Bắn!',
    type: 'brown',
    subType: 'action',
    description: 'Bắn 1 người chơi trong tầm vũ khí (mất 1 máu nếu không né được). Giới hạn 1 lá/lượt.',
    targetMode: 'player_in_range',
  },
  [CARD_NAMES.MISSED]: {
    viName: 'Né Đòn!',
    type: 'brown',
    subType: 'action',
    description: 'Chơi ngoài lượt để né 1 lá Bang! hoặc Gatling.',
    targetMode: 'reactive',
  },
  [CARD_NAMES.BEER]: {
    viName: 'Bia Rượu',
    type: 'brown',
    subType: 'action',
    description: 'Hồi 1 máu (không vượt quá tối đa). Tự cứu 1 máu khi sắp chết. Vô hiệu khi còn 2 người.',
    targetMode: 'self',
  },
  [CARD_NAMES.PANIC]: {
    viName: 'Cướp Bài!',
    type: 'brown',
    subType: 'action',
    description: 'Lấy 1 lá bài (trên tay hoặc trước mặt) từ người chơi ở khoảng cách 1.',
    targetMode: 'player_dist_1_with_cards',
  },
  [CARD_NAMES.CAT_BALOU]: {
    viName: 'Phá Bài',
    type: 'brown',
    subType: 'action',
    description: 'Ép bất kỳ người chơi nào (mọi khoảng cách) bỏ 1 lá bài (trên tay hoặc trước mặt).',
    targetMode: 'player_any_with_cards',
  },
  [CARD_NAMES.DUEL]: {
    viName: 'Quyết Đấu',
    type: 'brown',
    subType: 'action',
    description: 'Thách đấu 1 người chơi bất kỳ. Luân phiên đánh Bang!, ai hết trước mất 1 máu.',
    targetMode: 'player_any',
  },
  [CARD_NAMES.INDIANS]: {
    viName: 'Thổ Dân Tập Kích!',
    type: 'brown',
    subType: 'action',
    description: 'Mọi người chơi khác phải đánh ra 1 lá Bang! hoặc mất 1 máu.',
    targetMode: 'none',
  },
  [CARD_NAMES.GENERAL_STORE]: {
    viName: 'Tiệm Tạp Hóa',
    type: 'brown',
    subType: 'action',
    description: 'Lật số lá bằng số người sống; lần lượt theo chiều kim đồng hồ chọn lấy 1 lá.',
    targetMode: 'none',
  },
  [CARD_NAMES.STAGECOACH]: {
    viName: 'Xe Ngựa Thư',
    type: 'brown',
    subType: 'action',
    description: 'Rút ngay 2 lá bài từ chồng bài rút.',
    targetMode: 'none',
  },
  [CARD_NAMES.GATLING]: {
    viName: 'Súng Máy Gatling',
    type: 'brown',
    subType: 'action',
    description: 'Bắn tất cả người chơi khác (không tính khoảng cách hay giới hạn Bang!). Có thể né bằng Missed!/Barrel.',
    targetMode: 'none',
  },
  [CARD_NAMES.SALOON]: {
    viName: 'Quán Rượu Saloon',
    type: 'brown',
    subType: 'action',
    description: 'Tất cả người chơi còn sống hồi 1 máu (không vượt quá máu tối đa).',
    targetMode: 'none',
  },
  [CARD_NAMES.WELLS_FARGO]: {
    viName: 'Ngân Hàng Wells Fargo',
    type: 'brown',
    subType: 'action',
    description: 'Rút ngay 3 lá bài từ chồng bài rút.',
    targetMode: 'none',
  },
  [CARD_NAMES.VOLCANIC]: {
    viName: 'Volcanic (Tầm 1)',
    type: 'blue',
    subType: 'weapon',
    range: 1,
    description: 'Vũ khí tầm bắn 1. Cho phép đánh không giới hạn số lượng Bang! trong lượt.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.SCHOFIELD]: {
    viName: 'Schofield (Tầm 2)',
    type: 'blue',
    subType: 'weapon',
    range: 2,
    description: 'Vũ khí tầm bắn 2.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.REMINGTON]: {
    viName: 'Remington (Tầm 3)',
    type: 'blue',
    subType: 'weapon',
    range: 3,
    description: 'Vũ khí tầm bắn 3.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.REV_CARABINE]: {
    viName: 'Rev. Carabine (Tầm 4)',
    type: 'blue',
    subType: 'weapon',
    range: 4,
    description: 'Vũ khí tầm bắn 4.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.WINCHESTER]: {
    viName: 'Winchester (Tầm 5)',
    type: 'blue',
    subType: 'weapon',
    range: 5,
    description: 'Vũ khí tầm bắn 5.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.BARREL]: {
    viName: 'Thùng Rượu (Barrel)',
    type: 'blue',
    subType: 'equipment',
    description: 'Khi bị nhắm bởi Bang! hoặc Gatling, rút kiểm tra: chất Cơ (♥) = tự động né.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.MUSTANG]: {
    viName: 'Ngựa Hoang (Mustang)',
    type: 'blue',
    subType: 'equipment',
    description: 'Người chơi khác nhìn thấy bạn ở khoảng cách +1.',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.SCOPE]: {
    viName: 'Ống Ngắm (Scope)',
    type: 'blue',
    subType: 'equipment',
    description: 'Bạn nhìn thấy tất cả người chơi khác ở khoảng cách -1 (tối thiểu 1).',
    targetMode: 'equip_self',
  },
  [CARD_NAMES.JAIL]: {
    viName: 'Nhà Tù (Jail)',
    type: 'blue',
    subType: 'equipment',
    description: 'Đặt trước mặt người chơi khác (trừ Sheriff). Đầu lượt rút kiểm tra: Cơ (♥) thoát tù, ngược lại mất lượt.',
    targetMode: 'player_jail',
  },
  [CARD_NAMES.DYNAMITE]: {
    viName: 'Thuốc Nổ (Dynamite)',
    type: 'blue',
    subType: 'equipment',
    description: 'Đầu lượt rút kiểm tra: 2–9 Bích (♠) phát nổ gây 3 sát thương! Không nổ sẽ chuyển theo chiều kim đồng hồ.',
    targetMode: 'equip_self',
  },
};

export const CHARACTERS = [
  {
    id: 'bart_cassidy',
    name: 'Bart Cassidy',
    hp: 4,
    title: 'Tay Súng Lì Đòn',
    ability: 'Mỗi khi mất 1 máu, rút ngay 1 lá bài từ chồng bài.',
    active: false,
  },
  {
    id: 'black_jack',
    name: 'Black Jack',
    hp: 4,
    title: 'Con Bạc Khét Tiếng',
    ability: 'Giai đoạn rút bài: lật lá thứ 2; nếu là chất Đỏ (♥/♦), được rút thêm lá thứ 3.',
    active: false,
  },
  {
    id: 'calamity_janet',
    name: 'Calamity Janet',
    hp: 4,
    title: 'Nữ Xạ Thủ Song Kiếm',
    ability: 'Có thể dùng Bang! như Missed! và dùng Missed! như Bang!.',
    active: true,
  },
  {
    id: 'el_gringo',
    name: 'El Gringo',
    hp: 3,
    title: 'Bóng Ma Biên Giới',
    ability: 'Mỗi khi mất 1 máu do người khác gây ra, rút ngẫu nhiên 1 lá từ tay kẻ đó.',
    active: false,
  },
  {
    id: 'jesse_jones',
    name: 'Jesse Jones',
    hp: 4,
    title: 'Kẻ Đạo Tặc Khôn Ngoan',
    ability: 'Giai đoạn rút bài: có thể chọn rút lá đầu tiên ngẫu nhiên từ tay người khác thay vì chồng bài.',
    active: false,
  },
  {
    id: 'jourdonnais',
    name: 'Jourdonnais',
    hp: 4,
    title: 'Pháp Sư May Mắn',
    ability: 'Luôn có hiệu ứng như đang trang bị sẵn 1 Barrel (có thể cộng dồn nếu đặt thêm Barrel thật).',
    active: false,
  },
  {
    id: 'kit_carlson',
    name: 'Kit Carlson',
    hp: 4,
    title: 'Nhà Thám Hiểm Lão Luyện',
    ability: 'Giai đoạn rút bài: xem 3 lá trên cùng chồng bài, chọn 2 lá lên tay và trả 1 lá lên đỉnh.',
    active: false,
  },
  {
    id: 'lucky_duke',
    name: 'Lucky Duke',
    hp: 4,
    title: 'Công Tử Vận Đỏ',
    ability: 'Mỗi khi rút kiểm tra (Barrel, Jail, Dynamite), lật 2 lá và chọn 1 lá theo ý muốn.',
    active: false,
  },
  {
    id: 'paul_regret',
    name: 'Paul Regret',
    hp: 3,
    title: 'Kỵ Sĩ Cô Độc',
    ability: 'Luôn có hiệu ứng như đang trang bị sẵn Mustang (+1 khoảng cách phòng thủ).',
    active: false,
  },
  {
    id: 'pedro_ramirez',
    name: 'Pedro Ramirez',
    hp: 4,
    title: 'Kẻ Đào Mộ',
    ability: 'Giai đoạn rút bài: có thể chọn rút lá đầu tiên từ đỉnh chồng bài bỏ thay vì chồng bài rút.',
    active: false,
  },
  {
    id: 'rose_doolan',
    name: 'Rose Doolan',
    hp: 4,
    title: 'Mắt Đại Bàng',
    ability: 'Luôn có hiệu ứng như đang trang bị sẵn Scope (-1 khoảng cách tấn công).',
    active: false,
  },
  {
    id: 'sid_ketchum',
    name: 'Sid Ketchum',
    hp: 4,
    title: 'Thầy Lang Miền Tây',
    ability: 'Trong lượt của mình, có thể bỏ 2 lá bất kỳ trên tay để hồi 1 máu (dùng nhiều lần).',
    active: true,
  },
  {
    id: 'slab_the_killer',
    name: 'Slab the Killer',
    hp: 4,
    title: 'Đồ Tể Tàn Nhẫn',
    ability: 'Đối thủ cần dùng 2 lá Missed! (hoặc 1 Barrel + 1 Missed!) mới né được Bang! của hắn.',
    active: false,
  },
  {
    id: 'suzy_lafayette',
    name: 'Suzy Lafayette',
    hp: 4,
    title: 'Quý Cô Không Bàn Tay Trống',
    ability: 'Ngay khi trên tay hết sạch bài, lập tức rút ngay 1 lá từ chồng bài.',
    active: false,
  },
  {
    id: 'vulture_sam',
    name: 'Vulture Sam',
    hp: 4,
    title: 'Kền Kền Sa Mạc',
    ability: 'Khi một người chơi khác bị loại, lấy toàn bộ bài trên tay và trước mặt của người đó.',
    active: false,
  },
  {
    id: 'willy_the_kid',
    name: 'Willy the Kid',
    hp: 4,
    title: 'Tay Súng Bắn Nhanh',
    ability: 'Được đánh không giới hạn số lượng Bang! trong lượt của mình.',
    active: false,
  },
];

export const PHASES = {
  START_TURN: 'START_TURN',
  DRAW: 'DRAW',
  PLAY: 'PLAY',
  DISCARD: 'DISCARD',
  RESPONSE: 'RESPONSE',
  GAME_OVER: 'GAME_OVER',
};

export const PENDING_TYPES = {
  // Draw phase character choices
  DRAW_CHOICE_JESSE_PEDRO: 'DRAW_CHOICE_JESSE_PEDRO',
  KIT_CARLSON_PICK: 'KIT_CARLSON_PICK',
  // Draw check (Lucky Duke)
  LUCKY_DUKE_CHECK: 'LUCKY_DUKE_CHECK',
  // Card targeting / sub-choices
  PICK_TARGET_CARD: 'PICK_TARGET_CARD', // Panic / Cat Balou choosing hand vs equipment
  GENERAL_STORE_PICK: 'GENERAL_STORE_PICK',
  // Defense / Responses
  DEFEND_BANG: 'DEFEND_BANG',
  DEFEND_GATLING: 'DEFEND_GATLING',
  DEFEND_INDIANS: 'DEFEND_INDIANS',
  DEFEND_DUEL: 'DEFEND_DUEL',
};

export const ACTION_TYPES = {
  PLAY_CARD: 'PLAY_CARD',
  END_TURN: 'END_TURN',
  DISCARD_CARDS: 'DISCARD_CARDS',
  USE_SID_KETCHUM: 'USE_SID_KETCHUM',
  // Draw phase choices
  JESSE_CHOOSE_TARGET: 'JESSE_CHOOSE_TARGET',
  PEDRO_CHOOSE_SOURCE: 'PEDRO_CHOOSE_SOURCE',
  KIT_CARLSON_CHOOSE: 'KIT_CARLSON_CHOOSE',
  // Lucky Duke choice
  LUCKY_DUKE_CHOOSE: 'LUCKY_DUKE_CHOOSE',
  // Panic / Cat Balou card choice
  CHOOSE_TARGET_CARD: 'CHOOSE_TARGET_CARD',
  // General store choice
  GENERAL_STORE_CHOOSE: 'GENERAL_STORE_CHOOSE',
  // Combat responses
  RESPOND_DEFENSE: 'RESPOND_DEFENSE',
};

export const BOT_NAMES = [
  'Doc Holliday',
  'Annie Oakley',
  'Wyatt Earp',
  'Belle Starr',
  'Wild Bill',
  'Billy the Kid',
  'Buffalo Bill',
  'Jane Canary',
];
