import type { AchievementDef } from '../types';
import type { SaveData } from '../state/save';
import { CHAPTERS } from './chapters';

export const ACHIEVEMENTS: AchievementDef[] = [
  // 章節進度成就（19 項）
  { id: 'first_crack', title: '夜班開張', description: '成功破譯任意第 1 道密碼鎖', category: 'chapter', icon: 'key' },
  { id: 'ch1_clear', title: '活版印刷大師', description: '完成第 1 章「藏」全部 7 關', category: 'chapter', icon: 'typewriter' },
  { id: 'ch2_clear', title: '高盧軍團密使', description: '完成第 2 章「移」全部 7 關', category: 'chapter', icon: 'compass' },
  { id: 'ch3_clear', title: '抄經室破譯者', description: '完成第 3 章「換」全部 7 關', category: 'chapter', icon: 'book' },
  { id: 'ch4_clear', title: '鐘錶轉輪宗師', description: '完成第 4 章「織」全部 7 關', category: 'chapter', icon: 'gear' },
  { id: 'ch5_clear', title: '黃金總庫之主', description: '完成第 5 章「鑰」全部 7 關', category: 'chapter', icon: 'vault' },
  { id: 'ch6_clear', title: '鏡象星軌宗師', description: '完成第 6 章「鏡」全部 7 關', category: 'chapter', icon: 'compass' },
  { id: 'all_chapters', title: '深夜館長認證', description: '累計破譯 28 道展廳關卡', category: 'chapter', icon: 'trophy' },
  { id: 'all_35_clear', title: '五翼全館通關', description: '累計破譯 35 道展廳關卡', category: 'chapter', icon: 'trophy' },
  { id: 'all_42_clear', title: '六翼大滿貫', description: '通關全部 6 大展區共 42 道關卡', category: 'chapter', icon: 'trophy' },
  { id: 'halfway_vault', title: '半夜巡館', description: '累計解開 14 道不同關卡', category: 'chapter', icon: 'clock' },
  { id: 'morse_listener', title: '無線電截聽員', description: '通關 1-5「邊框摩斯」', category: 'chapter', icon: 'wave' },
  { id: 'polybius_nav', title: '棋盤定位師', description: '通關 4-3「波利比奧斯方陣」', category: 'chapter', icon: 'grid' },
  { id: 'enigma_breaker', title: '布萊切利繼承人', description: '破譯關卡 4-7「恩尼格瑪終極密令」', category: 'chapter', icon: 'shield' },
  { id: 'a1z26_solver', title: '序數啟蒙', description: '通關 5-1「序數金庫」', category: 'chapter', icon: 'key' },
  { id: 'baconian_solver', title: '雙態隱士', description: '通關 5-2「培根雙態」', category: 'chapter', icon: 'eye' },
  { id: 'affine_solver', title: '模算術專家', description: '通關 5-3「仿射線性」', category: 'chapter', icon: 'sliders' },
  { id: 'xor_solver', title: '位元解碼者', description: '通關 5-4「十六進位 XOR」', category: 'chapter', icon: 'terminal' },
  { id: 'playfair_solver', title: '雙字方陣破譯師', description: '通關 6-4「普萊費爾 5×5 方陣」', category: 'chapter', icon: 'grid' },

  // 精通與星級成就（16 項）
  { id: 'first_three_star', title: '零提示完美解', description: '首次在不使用提示下獲得 3 星評價', category: 'mastery', icon: 'star' },
  { id: 'ten_stars', title: '星光初綻', description: '累計獲得 10 顆星', category: 'mastery', icon: 'star' },
  { id: 'thirty_stars', title: '金星典藏家', description: '累計獲得 30 顆星', category: 'mastery', icon: 'star' },
  { id: 'sixty_stars', title: '首席密碼官', description: '累計獲得 60 顆星', category: 'mastery', icon: 'trophy' },
  { id: 'perfect_all', title: '八十四星傳奇', description: '累計獲得 84 顆星以上', category: 'mastery', icon: 'trophy' },
  { id: 'perfect_105', title: '百五星至高典藏', description: '累計獲得 105 顆星以上', category: 'mastery', icon: 'trophy' },
  { id: 'stars_126', title: '百廿六星穹頂冠冕', description: '全部 42 關皆達成 3 星（126 / 126 星）', category: 'mastery', icon: 'trophy' },
  { id: 'ch1_perfect', title: '無瑕排版', description: '第 1 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch2_perfect', title: '凱薩欽點', description: '第 2 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch3_perfect', title: '羊皮紙聖手', description: '第 3 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch4_perfect', title: '精密零誤差', description: '第 4 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch5_perfect', title: '黃金純度滿分', description: '第 5 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch6_perfect', title: '星軌零誤差', description: '第 6 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'speed_demon', title: '閃電破譯', description: '在 20 秒內無提示解開任意關卡', category: 'mastery', icon: 'bolt' },
  { id: 'grand_curator', title: '終極館長', description: '破譯第 5 章最終鎖 5-7「館長終極雙轉輪」', category: 'mastery', icon: 'shield' },
  { id: 'observatory_seal', title: '穹頂守望者', description: '破譯第 6 章最終鎖 6-7「觀測台總印」', category: 'mastery', icon: 'shield' },

  // 探索與工具成就（16 項）
  { id: 'use_workbench', title: '工欲善其事', description: '首次開啟互動式密碼學工作台', category: 'explorer', icon: 'sliders' },
  { id: 'use_analyzer', title: '結構診斷師', description: '在工作台執行自動重合指數（IC）密文診斷', category: 'explorer', icon: 'bolt' },
  { id: 'use_flashlight', title: '手電筒巡夜', description: '開啟隨身手電筒檢視暗處細節', category: 'explorer', icon: 'light' },
  { id: 'use_inspect', title: '細節放大鏡', description: '使用近距離檢視模式細讀題目牆', category: 'explorer', icon: 'eye' },
  { id: 'use_keypad', title: '觸控打字員', description: '展開並使用可摺疊虛擬鍵盤輸入字母', category: 'explorer', icon: 'typewriter' },
  { id: 'keycap_3d_typist', title: '黃銅指尖', description: '直接點擊 3D 實體機械鍵帽完成字母輸入', category: 'explorer', icon: 'keyboard' },
  { id: 'walk_between_rooms', title: '漫步連通長廊', description: '步行穿越連通拱門前往相鄰展廳', category: 'explorer', icon: 'compass' },
  { id: 'backtrack_visitor', title: '故地重遊', description: '步行折返先前已解鎖的展廳再次巡視', category: 'explorer', icon: 'clock' },
  { id: 'glass_wall_reader', title: '隔窗觀密', description: '透過展廳玻璃隔間觀察相鄰房間的展品與題目牆', category: 'explorer', icon: 'cube' },
  { id: 'ambient_listener', title: '夜聲傾聽者', description: '在開啟館內環境音景下完成 5 道展廳關卡', category: 'explorer', icon: 'volume' },
  { id: 'showcase_visitor', title: '機械鑑賞家', description: '造訪 360° 3D 密碼機模型鑑賞室', category: 'explorer', icon: 'compass' },
  { id: 'showcase_tester', title: '鐘錶試機官', description: '在模型鑑賞室觸發機械試打運轉展示', category: 'explorer', icon: 'gear' },
  { id: 'write_note', title: '夜班手記', description: '在工作台草稿紙寫下推理筆記', category: 'explorer', icon: 'pen' },
  { id: 'codex_scholar', title: '密碼史學者', description: '解鎖 12 篇以上館長手札典藏', category: 'explorer', icon: 'book' },
  { id: 'codex_master_25', title: '典藏編纂家', description: '解鎖 25 篇以上館長手札典藏', category: 'explorer', icon: 'book' },
  { id: 'codex_collector_35', title: '博覽群書的館長', description: '解鎖 35 篇以上館長手札典藏', category: 'explorer', icon: 'book' },

  // 無限挑戰模式成就（9 項）
  { id: 'challenge_first', title: '加夜班試煉', description: '完成 1 道無限隨機密碼挑戰', category: 'challenge', icon: 'terminal' },
  { id: 'challenge_daily_master', title: '今日值班達標', description: '完成任意一題「今日夜班挑戰」', category: 'challenge', icon: 'key' },
  { id: 'challenge_streak_3', title: '三連破譯', description: '在無限挑戰模式達成 3 連勝', category: 'challenge', icon: 'bolt' },
  { id: 'challenge_streak_5', title: '五連不敗', description: '在無限挑戰模式達成 5 連勝', category: 'challenge', icon: 'trophy' },
  { id: 'challenge_streak_10', title: '十連神算', description: '在無限挑戰模式達成 10 連勝', category: 'challenge', icon: 'trophy' },
  { id: 'challenge_streak_15', title: '十五連冠神算', description: '在 12 演算法無限挑戰模式達成 15 連勝', category: 'challenge', icon: 'trophy' },
  { id: 'challenge_ten', title: '不眠破譯機', description: '累計完成 10 道無限密碼挑戰', category: 'challenge', icon: 'gear' },
  { id: 'challenge_twenty_five', title: '永夜破譯大師', description: '累計完成 25 道 12 演算法無限密碼挑戰', category: 'challenge', icon: 'terminal' },
  { id: 'no_mistake_five', title: '一發入魂', description: '累計 5 道關卡首次嘗試即答對', category: 'challenge', icon: 'shield' },

  // v2.0.0 第 7–8 章與進階功能成就（15 項，總計 75 項）
  { id: 'ch7_clear', title: '冷戰電傳截聽官', description: '完成第 7 章「電」全部 7 關', category: 'chapter', icon: 'teletype' },
  { id: 'ch8_clear', title: '量子晶格破譯宗師', description: '完成第 8 章「量」全部 7 關', category: 'chapter', icon: 'quantum' },
  { id: 'all_56_clear', title: '八翼萬象大滿貫', description: '通關全部 8 大展區共 56 道關卡', category: 'chapter', icon: 'award' },
  { id: 'bifid_solver', title: '二分座標剖析手', description: '通關 7-1「二分座標初探」', category: 'chapter', icon: 'grid' },
  { id: 'autokey_solver', title: '滾動流解密者', description: '通關 7-3「自動延展密鑰」', category: 'chapter', icon: 'wave' },
  { id: 'baudot_solver', title: '穿孔紙帶技師', description: '通關 7-5「五軌穿孔紙帶」', category: 'chapter', icon: 'teletype' },
  { id: 'nihilist_solver', title: '座標和運算師', description: '通關 8-1「虛無主義座標和」', category: 'chapter', icon: 'grid' },
  { id: 'hill_solver', title: '希爾線性代數家', description: '通關 8-3「希爾二階矩陣」', category: 'chapter', icon: 'sliders' },
  { id: 'rsa_solver', title: '非對稱數論傳人', description: '通關 8-5「非對稱質數金鑰」', category: 'chapter', icon: 'key' },
  { id: 'quantum_sovereign', title: '萬象終極館長', description: '破譯第 8 章最終鎖 8-7「萬象密碼館終極聖印」', category: 'mastery', icon: 'award' },
  { id: 'ch7_perfect', title: '零雜訊電傳長官', description: '第 7 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'ch8_perfect', title: '量子相干滿星者', description: '第 8 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'stars_168', title: '百六八星皇家極冠', description: '全部 56 關皆達成 3 星（168 / 168 星）', category: 'mastery', icon: 'trophy' },
  { id: 'exploded_inspector', title: '透視機械結構師', description: '在 360° 模型鑑賞室開啟「機械結構拆解」視圖', category: 'explorer', icon: 'layers' },
  { id: 'codex_all_52', title: '全館典藏大成者', description: '解鎖全館 52 篇以上館長手札典藏', category: 'explorer', icon: 'book' },

  // v2.1.0 第 9 章、極速競時、閃電戰、工坊與金庫門成就（15 項，總計 90 項）
  { id: 'ch9_clear', title: '全息光學大師', description: '完成第 9 章「幻」全部 7 關', category: 'chapter', icon: 'hologram' },
  { id: 'all_63_clear', title: '九翼大圓滿宗師', description: '通關全館 9 大展區共 63 道關卡', category: 'chapter', icon: 'award' },
  { id: 'grille_solver', title: '旋轉格柵透視者', description: '通關 9-1「九宮旋轉格柵」', category: 'chapter', icon: 'grid' },
  { id: 'foursquare_solver', title: '四方雙鑰折射師', description: '通關 9-3「四方雙鑰折射」', category: 'chapter', icon: 'compass' },
  { id: 'adfgx_solver', title: '前線雙階分餾官', description: '通關 9-5「雙階分餾電碼」', category: 'chapter', icon: 'terminal' },
  { id: 'hologram_sovereign', title: '幻境終極館長', description: '破譯第 9 章終鎖 9-7「萬象全息終極聖印」', category: 'mastery', icon: 'hologram' },
  { id: 'ch9_perfect', title: '零像差光學奇才', description: '第 9 章全數達成 3 星', category: 'mastery', icon: 'star' },
  { id: 'stars_150', title: '百五十星璀璨館長', description: '累計獲得 150 顆星以上', category: 'mastery', icon: 'star' },
  { id: 'stars_189', title: '百八九星九翼神冠', description: '全館 63 關皆達成 3 星（189 / 189 星）', category: 'mastery', icon: 'trophy' },
  { id: 'codex_all_60', title: '萬象博物全書纂修者', description: '解鎖全館全部 60 篇館長手札典藏', category: 'explorer', icon: 'book' },
  { id: 'door_showcase_inspector', title: '金門機械鑑賞員', description: '於 360° 鑑賞室檢視並開合金庫互動大門', category: 'explorer', icon: 'vault' },
  { id: 'speedrun_first', title: '整章競時破關', description: '完成任一章節「章節極速競時賽」', category: 'challenge', icon: 'timer' },
  { id: 'speedrun_sub120', title: '兩分鐘速通傳說', description: '於「章節極速競時賽」以 120 秒內通關單章 7 關', category: 'challenge', icon: 'bolt' },
  { id: 'blitz_master_5', title: '一分鐘五連閃電手', description: '於「60 秒限時閃電戰」單局解出 5 題以上', category: 'challenge', icon: 'timer' },
  { id: 'workshop_artisan', title: '謎題工坊工藝師', description: '於「謎題工坊」發佈自訂密室或完成特約密室挑戰', category: 'explorer', icon: 'wrench' },
];

export function evaluateAchievements(save: SaveData): string[] {
  const newlyUnlocked: string[] = [];
  const has = (id: string) => save.achievements.includes(id);
  const unlock = (id: string) => {
    if (!has(id)) newlyUnlocked.push(id);
  };

  const solvedIds = Object.keys(save.records);
  const records = Object.values(save.records);
  const totalStars = records.reduce((s, r) => s + r.stars, 0);
  const extraFlags = save.flags as Record<string, boolean | undefined>;

  if (solvedIds.length >= 1) unlock('first_crack');
  if (solvedIds.length >= 14) unlock('halfway_vault');
  if (solvedIds.length >= 28) unlock('all_chapters');
  if (solvedIds.length >= 35) unlock('all_35_clear');
  if (solvedIds.length >= 42) unlock('all_42_clear');
  if (solvedIds.length >= 56) unlock('all_56_clear');
  if (solvedIds.length >= 63) unlock('all_63_clear');

  if (save.records['1-5']) unlock('morse_listener');
  if (save.records['4-3']) unlock('polybius_nav');
  if (save.records['4-7']) unlock('enigma_breaker');
  if (save.records['5-1']) unlock('a1z26_solver');
  if (save.records['5-2']) unlock('baconian_solver');
  if (save.records['5-3']) unlock('affine_solver');
  if (save.records['5-4']) unlock('xor_solver');
  if (save.records['5-7']) unlock('grand_curator');
  if (save.records['6-4'] || save.records['6-3']) unlock('playfair_solver');
  if (save.records['6-7']) unlock('observatory_seal');
  if (save.records['7-1']) unlock('bifid_solver');
  if (save.records['7-3']) unlock('autokey_solver');
  if (save.records['7-5']) unlock('baudot_solver');
  if (save.records['8-1']) unlock('nihilist_solver');
  if (save.records['8-3']) unlock('hill_solver');
  if (save.records['8-5']) unlock('rsa_solver');
  if (save.records['8-7']) unlock('quantum_sovereign');
  if (save.records['9-1']) unlock('grille_solver');
  if (save.records['9-3']) unlock('foursquare_solver');
  if (save.records['9-5']) unlock('adfgx_solver');
  if (save.records['9-7']) unlock('hologram_sovereign');

  const chCleared = (idx: number) => {
    const ch = CHAPTERS.find((c) => c.index === idx);
    return ch ? ch.levels.every((l) => Boolean(save.records[l.id])) : false;
  };
  const chPerfect = (idx: number) => {
    const ch = CHAPTERS.find((c) => c.index === idx);
    return ch ? ch.levels.every((l) => (save.records[l.id]?.stars ?? 0) === 3) : false;
  };

  if (chCleared(1)) unlock('ch1_clear');
  if (chCleared(2)) unlock('ch2_clear');
  if (chCleared(3)) unlock('ch3_clear');
  if (chCleared(4)) unlock('ch4_clear');
  if (chCleared(5)) unlock('ch5_clear');
  if (chCleared(6)) unlock('ch6_clear');
  if (chCleared(7)) unlock('ch7_clear');
  if (chCleared(8)) unlock('ch8_clear');
  if (chCleared(9)) unlock('ch9_clear');

  if (chPerfect(1)) unlock('ch1_perfect');
  if (chPerfect(2)) unlock('ch2_perfect');
  if (chPerfect(3)) unlock('ch3_perfect');
  if (chPerfect(4)) unlock('ch4_perfect');
  if (chPerfect(5)) unlock('ch5_perfect');
  if (chPerfect(6)) unlock('ch6_perfect');
  if (chPerfect(7)) unlock('ch7_perfect');
  if (chPerfect(8)) unlock('ch8_perfect');
  if (chPerfect(9)) unlock('ch9_perfect');

  if (records.some((r) => r.stars === 3)) unlock('first_three_star');
  if (totalStars >= 10) unlock('ten_stars');
  if (totalStars >= 30) unlock('thirty_stars');
  if (totalStars >= 60) unlock('sixty_stars');
  if (totalStars >= 84) unlock('perfect_all');
  if (totalStars >= 105) unlock('perfect_105');
  if (totalStars >= 126) unlock('stars_126');
  if (totalStars >= 150) unlock('stars_150');
  if (totalStars >= 168) unlock('stars_168');
  if (totalStars >= 189) unlock('stars_189');

  if (records.some((r) => r.bestTimeSec <= 20 && r.hintsUsed === 0)) unlock('speed_demon');
  if (records.filter((r) => r.attempts === 1).length >= 5) unlock('no_mistake_five');

  if (save.flags.usedWorkbench) unlock('use_workbench');
  if (save.flags.usedAnalyzer) unlock('use_analyzer');
  if (save.flags.usedFlashlight) unlock('use_flashlight');
  if (save.flags.usedInspect) unlock('use_inspect');
  if (save.flags.usedKeypad) unlock('use_keypad');
  if (save.flags.usedShowcase) unlock('showcase_visitor');
  if (save.flags.testedShowcase) unlock('showcase_tester');
  if (extraFlags.usedDoorShowcase) unlock('door_showcase_inspector');
  if (extraFlags.used3DKeyboard || extraFlags.used3DKeycap || extraFlags.used3dKeycap) unlock('keycap_3d_typist');
  if (extraFlags.walkedBetweenRooms) unlock('walk_between_rooms');
  if (extraFlags.backtrackedRoom) unlock('backtrack_visitor');
  if (extraFlags.readGlassSignage || extraFlags.readGlassWall) unlock('glass_wall_reader');
  if (extraFlags.usedExplodedView) unlock('exploded_inspector');
  if (
    extraFlags.listenedAmbient ||
    (!save.settings.muted && save.settings.ambientVolume > 0 && solvedIds.length >= 5)
  ) {
    unlock('ambient_listener');
  }
  if (Object.values(save.notes).some((n) => n.trim().length > 0)) unlock('write_note');
  if (save.unlockedCodex.length >= 12) unlock('codex_scholar');
  if (save.unlockedCodex.length >= 25) unlock('codex_master_25');
  if (save.unlockedCodex.length >= 35) unlock('codex_collector_35');
  if (save.unlockedCodex.length >= 52) unlock('codex_all_52');
  if (save.unlockedCodex.length >= 60) unlock('codex_all_60');

  if (save.challenge.totalSolved >= 1) unlock('challenge_first');
  if (Boolean(save.challenge.dailySolvedDate)) unlock('challenge_daily_master');
  if (save.challenge.bestStreak >= 3) unlock('challenge_streak_3');
  if (save.challenge.bestStreak >= 5) unlock('challenge_streak_5');
  if (save.challenge.bestStreak >= 10) unlock('challenge_streak_10');
  if (save.challenge.bestStreak >= 15) unlock('challenge_streak_15');
  if (save.challenge.totalSolved >= 10) unlock('challenge_ten');
  if (save.challenge.totalSolved >= 25) unlock('challenge_twenty_five');
  if ((save.challenge.bestBlitzScore ?? 0) >= 5) unlock('blitz_master_5');

  const speedruns = Object.values(save.speedrunBest ?? {});
  if (speedruns.length >= 1) unlock('speedrun_first');
  if (speedruns.some((t) => t > 0 && t <= 120)) unlock('speedrun_sub120');
  if ((save.workshopCreated ?? 0) >= 1 || (save.workshopSolved?.length ?? 0) >= 1) {
    unlock('workshop_artisan');
  }

  return newlyUnlocked;
}
