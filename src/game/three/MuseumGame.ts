import * as THREE from 'three';
import type { ChapterDef, GameSettings, MachineKind, PuzzleLevel } from '../types';
import { normalize } from '../crypto/cipher';
import { drawToolWall } from '../data/toolData';
import { sfx } from '../audio/sfx';
import { PostFX, applyStudioEnvironment } from './postfx';
import { buildLobbyAtmosphere, type LobbyAtmosphere } from './lobbyAtmosphere';
import {
  DEFAULT_ATMOSPHERE,
  buildBoothArchitecture,
  buildHallArchitecture,
  chapterAtmosphere,
  type ChapterArch,
} from './chapterArchitecture';
import {
  disposeAllCachedTextures,
  getLetterTileTexture,
  getMarbleFloorTexture,
  getParquetTexture,
  getWallPanelTexture,
  makeButtonCapTexture,
  makePuzzleWallTexture,
} from './textures';
import {
  buildAstrolabeTower,
  buildDeskCuratorProps,
  buildGrandfatherClock,
  buildHallExhibits,
  buildHeroMachine,
  buildRoomCornerVitrine,
  buildShowcasePedestal,
  buildVaultDoor,
  type AnimatedMachineRig,
  type AstrolabeTowerRig,
  type GrandfatherClockRig,
  type VaultDoorRig,
} from './models';
import { Keyboard3DRig } from './keyboard3d';
import { buildHub, HUB, type HubRig } from './hub';
import {
  buildHallScenery,
  CHAPTER_LANDMARK_SPECS,
  COURTYARD_CIPHER_RELICS,
  type HallSceneryRig,
} from './scenery';
import { CHAPTERS } from '../data/chapters';

export type MachineStatus = 'idle' | 'wrong' | 'ok';
export type InteractKind = 'none' | 'machine' | 'door' | 'tool' | 'wall' | 'sign' | 'vista' | 'prop' | 'submit' | 'back' | 'clear';
export type ShowcaseKind = MachineKind | 'clock' | 'door';

export interface LevelUIState {
  screen: 'lobby' | 'level' | 'showcase';
  chapterIndex: number;
  chapterName: string;
  chapterSubtitle: string;
  chapterEra: string;
  levelId: string;
  levelTitle: string;
  answerLabel: string;
  answerLength: number;
  input: string;
  status: MachineStatus;
  prompt: string;
  toolWallTitle?: string;
  levelIndex: number;
  levelCount: number;
  hint: boolean;
  focused: InteractKind;
  hovered: InteractKind;
  /** 指向章節專屬互動物件時的提示文字。 */
  propLabel?: string;
  doorOpen: boolean;
  inspecting: 'none' | 'wall' | 'tool' | 'sign' | 'vista';
  flashlightOn: boolean;
  elapsedSec: number;
  isLastLevel: boolean;
  // v1.3.0 連通展間與準星聚焦／3D 鍵盤狀態
  canFocusInput?: boolean;
  currentRoomIndex?: number;
  doorStates?: boolean[];
  keyboard3dOpen?: boolean;
  // v2.1.0 自訂工坊密室模式
  isCustomLevel?: boolean;
  // v2.2.0 中央序廳：準星對準的大門提示
  hubPrompt?: string;
  hubNearIndex?: number;
}

export type ShowcaseLightingMode = 'warm' | 'blueprint' | 'emerald' | 'violet';
export type ShowcaseCameraPreset = 'iso' | 'front' | 'top' | 'macro';

interface GameCallbacks {
  onUI: (state: LevelUIState) => void;
  onSolved: (
    levelId: string,
    chapter: number,
    levelIndex: number,
    answer: string,
    meta: { timeSec: number; attempts: number; codexUnlockId?: string },
  ) => void;
  onChapterComplete: (chapterIndex: number) => void;
  onInspectUsed?: () => void;
  onFlashlightUsed?: () => void;
  onRoomWalk?: (isBacktrack: boolean) => void;
  on3DKeycapUsed?: () => void;
  onGlassSignRead?: () => void;
  onCustomSolved?: (levelId: string, timeSec: number, attempts: number) => void;
  /** 玩家在序廳走入已開啟的大門。 */
  onEnterChapter?: (chapterIndex: number) => void;
  /** 連續約 4 秒平均幀時間過高時通知上層降低畫質。 */
  onLowFps?: () => void;
}

interface CorridorDoorRig {
  group: THREE.Group;
  pivot: THREE.Group;
  wheel: THREE.Group;
  lampBulbMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  update: (openProgress: number, isOpen: boolean, elapsed: number) => void;
}

interface RoomInstance {
  index: number;
  centerX: number;
  level: PuzzleLevel;
  input: string;
  status: MachineStatus;
  attempts: number;
  elapsed: number;
  doorOpen: boolean;
  openProgress: number;
  hintActive: boolean;
  hintSent: boolean;
  solvedNotified: boolean;
  machineRig: AnimatedMachineRig;
  doorRig: CorridorDoorRig;
  clockRig: GrandfatherClockRig | null;
  answerTiles: { mesh: THREE.Mesh; baseY: number; pop: number; lastKey: string }[];
  buttonMeshes: Map<string, { mesh: THREE.Mesh; baseY: number; press: number }>;
}

const BOOTH_W = 6.2;
const BOOTH_D = 6.2;
const ROOM_SPACING = 8.4;
const WALL_H = 3.35;
const DOOR_Z = 0.85;
const DOOR_W = 1.5;
const DOOR_H = 2.42;
const DOOR_OPEN_DURATION = 1.4;
const HALL_FLOOR = -0.65;
const HALL_BACK = 15.5;
const HALL_DEPTH = HALL_BACK - BOOTH_D / 2;
const HALL_CENTER_Z = (BOOTH_D / 2 + HALL_BACK) / 2;

const LAMP_LOCKED_HEX = 0xe04848;
const LAMP_UNLOCKED_HEX = 0x36c978;

const SHOWCASE_ACCENTS: Record<ShowcaseKind, number> = {
  typewriter: 0xd9a441,
  dial: 0xc99652,
  bricks: 0xc8a464,
  rotor: 0x7cb7ff,
  vault: 0xf0b84c,
  observatory: 0x60a5fa,
  teletype: 0x38d9a9,
  quantum: 0xc084fc,
  hologram: 0x22d3ee,
  clock: 0xd9a441,
  door: 0xd9a441,
};

interface GrandHallIntro {
  hallName: string;
  lines: string[];
}

const GRAND_HALL_INTROS: Record<number, GrandHallIntro> = {
  1: {
    hallName: '活版印刷與報業隱寫大廳',
    lines: [
      '下方下沉大展廳復原二十世紀初報社排版暗房與電報發訊長廊，',
      '中央星盤塔匯聚藏頭詩、異常字距與摩斯邊框等古典隱寫文物，',
      '見證資訊藏匿於日常鉛字報頁之間的黃金時代。',
    ],
  },
  2: {
    hallName: '羅馬元老院與凱撒移位碑廊',
    lines: [
      '下沉石砌柱廊典藏羅塞塔石碑複製品、斯巴達密碼棒與青銅星盤，',
      '自高盧戰記以降，古典軍事密碼以字母偏移與環狀刻度守護軍令，',
      '在宏偉石柱之間開啟系統化加密的歷史序章。',
    ],
  },
  3: {
    hallName: '文藝復興修道院替換密碼長廳',
    lines: [
      '觀景玻璃之外的下沉大廳陳列羊皮紙手抄本與活字替換密碼盤，',
      '十五世紀學者透過單表替換、關鍵字表與波利比奧斯方陣，',
      '將語言結構編織成層層交錯的符號迷宮。',
    ],
  },
  4: {
    hallName: '精密鐘錶與機電轉輪密碼大廳',
    lines: [
      '下沉大展廳矗立著古鐘齒輪紀念碑與多表轉輪機構原寸模型，',
      '隨著維吉尼亞方陣演化為步進式機電轉輪密碼機，',
      '每一次鍵擊都在齒輪嚙合間重新洗牌整座字母宇宙。',
    ],
  },
  5: {
    hallName: '國家黃金密碼總庫核心展廳',
    lines: [
      '腳下深沉的總庫大廳守護著博物館最高等級的複合加密典藏，',
      '五環真空管密碼原型機與星盤塔交輝映照於大理石穹頂之下，',
      '唯有精通隱寫、移位與數論破譯者方能開啟終極金門。',
    ],
  },
  6: {
    hallName: '星象觀測與雙字母方陣殿堂',
    lines: [
      '下沉星象大廳映照著天球軌道與多維加密矩陣的幾何結構，',
      '串聯古典方陣換位、敲擊碼與普萊費爾雙字替換的演進脈絡，',
      '每一道展廳光束皆記錄著人類守護秘密的智慧結晶。',
    ],
  },
  7: {
    hallName: '冷戰地下電傳截聽與流密碼展廳',
    lines: [
      '下沉空間閃爍著冷戰時期電傳室特有的螢光綠示波波形與繼電器微光，',
      '從比菲德二分方陣、自動延展密鑰到五軌穿孔電碼紙帶，',
      '忠實還原電波與熱線交鋒年代的即時流密碼工程。',
    ],
  },
  8: {
    hallName: '量子光學晶格與數論密碼終極殿堂',
    lines: [
      '博物館最深處的下沉殿堂在紫晶雷射折射下展現線性矩陣與質數對稱美學，',
      '匯聚 Nihilist 座標和、希爾二階矩陣與非對稱模冪金鑰原理，',
      '唯有通過全館八翼試煉的萬象館長方能見證終極聖印開啟。',
    ],
  },
  9: {
    hallName: '全息光學與旋轉格柵暗房大廳',
    lines: [
      '下沉光學暗房展示卡當旋轉格柵盤、四方密陣光學板與一戰 ADFGX 雙表裝置，',
      '二向色分光稜鏡與莫列干涉全息結晶折射出多重維度的密碼網格，',
      '唯有洞悉方位旋轉與雙座標幾何者能揭曉壓軸之幻光真相。',
    ],
  },
};

function stdMaterial(color: number | THREE.Color, roughness = 0.85, metalness = 0.05): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function dim(color: number, factor: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(factor);
}

function shortestAngleDelta(from: number, to: number): number {
  let diff = (to - from) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function buildLightweightChandelier(wallH: number, accent: number): THREE.Group {
  const lamp = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.34, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.48, metalness: 0.62 });

  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.07, 14), brass);
  canopy.position.y = wallH - 0.035;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.32, 8), dark);
  rod.position.y = wallH - 0.2;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 8, 20), brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = wallH - 0.36;

  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.3), brass);
    arm.position.set(Math.cos(a) * 0.16, wallH - 0.4, Math.sin(a) * 0.16);
    arm.rotation.y = -a + Math.PI / 2;
    lamp.add(arm);
  }

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0x252a32,
    roughness: 0.42,
    metalness: 0.58,
    side: THREE.DoubleSide,
  });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.24, 20, 1, true), shadeMat);
  shade.position.y = wallH - 0.48;
  const shadeTrim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.015, 8, 24), brass);
  shadeTrim.rotation.x = Math.PI / 2;
  shadeTrim.position.y = wallH - 0.6;

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe8a3,
    emissive: 0xffd25a,
    emissiveIntensity: 1.9,
    roughness: 0.3,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 12), bulbMat);
  bulb.position.y = wallH - 0.58;

  lamp.add(canopy, rod, collar, shade, shadeTrim, bulb);
  return lamp;
}

function buildCorridorDoor(accent: number, isFinalExit: boolean): CorridorDoorRig {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.82 });
  const darkBronze = new THREE.MeshStandardMaterial({ color: 0x252830, roughness: 0.44, metalness: 0.66 });
  const doorWood = new THREE.MeshStandardMaterial({
    color: isFinalExit ? 0x3b2a14 : 0x362417,
    roughness: 0.56,
    metalness: 0.22,
  });
  const insetWood = new THREE.MeshStandardMaterial({ color: 0x241810, roughness: 0.64, metalness: 0.14 });

  // 門框柱與上橫樑（留出 1.5m x 2.42m 淨通行門洞）
  const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.24, DOOR_H + 0.14, 0.14), brass);
  jambL.position.set(0, (DOOR_H + 0.14) / 2, -DOOR_W / 2 - 0.07);
  const jambR = jambL.clone();
  jambR.position.z = DOOR_W / 2 + 0.07;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, DOOR_W + 0.28), brass);
  lintel.position.set(0, DOOR_H + 0.08, 0);
  group.add(jambL, jambR, lintel);

  // 門頂精雕 3D 狀態指示燈座（鎖定紅燈 #e04848 -> 解鎖綠燈 #36c978）
  const housingPlate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.44), darkBronze);
  housingPlate.position.set(-0.14, DOOR_H + 0.28, 0);
  const housingRim = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.08, 18), brass);
  housingRim.rotation.z = Math.PI / 2;
  housingRim.position.set(-0.18, DOOR_H + 0.28, 0);

  // 燈罩保護銅環
  const cageRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 20), brass);
  cageRing.rotation.y = Math.PI / 2;
  cageRing.position.set(-0.23, DOOR_H + 0.28, 0);

  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: LAMP_LOCKED_HEX,
    emissive: LAMP_LOCKED_HEX,
    emissiveIntensity: 1.85,
    roughness: 0.2,
    metalness: 0.1,
  });
  const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 14), lampBulbMat);
  lampBulb.position.set(-0.22, DOOR_H + 0.28, 0);

  const lampLight = new THREE.PointLight(LAMP_LOCKED_HEX, 1.35, 5.2, 1.45);
  lampLight.position.set(-0.46, DOOR_H + 0.26, 0);
  group.add(housingPlate, housingRim, cageRing, lampBulb, lampLight);

  // 門軸樞紐（位於 z = -DOOR_W / 2 + 0.04，開啟時順時針旋轉 +1.52 rad 收入右側連廊前牆）
  const leafW = DOOR_W - 0.08;
  const leafH = DOOR_H - 0.04;
  const pivot = new THREE.Group();
  pivot.position.set(0.06, 0, -leafW / 2);
  group.add(pivot);

  const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, leafH, leafW), doorWood);
  leaf.position.set(0, leafH / 2, leafW / 2);
  leaf.userData.kind = 'door';
  pivot.add(leaf);

  // 雙面精雕黃銅門框與鑲板（從本展間與下一個展間回望皆完整美觀）
  for (const py of [0.64, 1.66]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.78, leafW - 0.34), brass);
    panel.position.set(0, py, leafW / 2);
    const inset = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.66, leafW - 0.46), insetWood);
    inset.position.set(0, py, leafW / 2);
    pivot.add(panel, inset);
  }

  // 四輻黃銅保險庫旋轉輪盤
  const wheel = new THREE.Group();
  wheel.position.set(-0.12, 1.18, leafW * 0.76);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 10, 24), brass);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);
  for (let i = 0; i < 4; i += 1) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8), brass);
    spoke.rotation.x = (i / 4) * Math.PI;
    wheel.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 12), brass);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  pivot.add(wheel);

  return {
    group,
    pivot,
    wheel,
    lampBulbMat,
    lampLight,
    update(openProgress: number, isOpen: boolean, elapsed: number) {
      const t = Math.max(0, Math.min(1, openProgress));
      // 三次緩動曲線（smoothstep），呈現沉重博物館大門緩慢推開的質感
      const eased = t * t * (3 - 2 * t);
      pivot.rotation.y = eased * 1.52;
      wheel.rotation.x = eased * Math.PI * 1.6;

      const targetHex = isOpen ? LAMP_UNLOCKED_HEX : LAMP_LOCKED_HEX;
      lampBulbMat.color.setHex(targetHex);
      lampBulbMat.emissive.setHex(targetHex);
      lampBulbMat.emissiveIntensity = isOpen
        ? 1.85 + Math.sin(elapsed * 2.4) * 0.25
        : 1.55 + Math.sin(elapsed * 3.8) * 0.3;
      lampLight.color.setHex(targetHex);
      lampLight.intensity = isOpen ? 1.55 : 1.15;
    },
  };
}

function makeRearGlassSignageTexture(
  chapter: ChapterDef,
  roomIndex: number,
  totalRooms: number,
  accentHex: string,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 460;
  const ctx = c.getContext('2d')!;

  // 霧面黑曜石玻璃底板
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 460);
  bgGrad.addColorStop(0, 'rgba(13, 17, 25, 0.94)');
  bgGrad.addColorStop(1, 'rgba(9, 12, 18, 0.96)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 460);

  // 外框雙金線
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 432);
  ctx.strokeStyle = 'rgba(255, 240, 200, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(24, 24, 976, 412);

  // 頂部導視列（← 前序展間 / ▼ 中央下沉大展廳 / 下一展間 →）
  ctx.fillStyle = 'rgba(217, 164, 65, 0.14)';
  ctx.fillRect(26, 26, 972, 62);
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.35)';
  ctx.beginPath();
  ctx.moveTo(26, 88);
  ctx.lineTo(998, 88);
  ctx.stroke();

  const prevId = roomIndex > 0 ? chapter.levels[roomIndex - 1].id : '';
  const nextId = roomIndex + 1 < totalRooms ? chapter.levels[roomIndex + 1].id : '';
  const leftDir = roomIndex > 0 ? `← 前序展間 (${prevId})` : '◆ 本章起點展間';
  const centerDir = '▼ 中央下沉大展廳';
  const rightDir = roomIndex + 1 < totalRooms ? `下一展間 (${nextId}) →` : '章節出口大門 →';

  ctx.font = '600 24px "Noto Sans TC", "IBM Plex Mono", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = roomIndex > 0 ? '#f3dfb0' : '#9ca3af';
  ctx.textAlign = 'left';
  ctx.fillText(leftDir, 46, 57);

  ctx.fillStyle = accentHex;
  ctx.textAlign = 'center';
  ctx.fillText(centerDir, 512, 57);

  ctx.fillStyle = '#f3dfb0';
  ctx.textAlign = 'right';
  ctx.fillText(rightDir, 978, 57);

  // 大展廳名稱與歷史年代
  const intro = GRAND_HALL_INTROS[chapter.index] ?? {
    hallName: `${chapter.name}字展區下沉大展廳`,
    lines: [
      '觀景玻璃之外的下沉大展廳典藏本展區代表性密碼文物與星盤塔，',
      '沿著連通展間逐一破譯牆面謎題並開啟保險庫大門，',
      '即可步行穿越整座夜班長廊並自由回溯已解鎖展間。',
    ],
  };

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8ecd0';
  ctx.font = '700 38px "Noto Serif TC", "Noto Sans TC", serif';
  ctx.fillText(`第 ${chapter.index} 展區 · ${intro.hallName}`, 512, 152);

  ctx.fillStyle = accentHex;
  ctx.font = '600 22px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.fillText(`${chapter.era}  ·  ${chapter.subtitle}  ·  展間 ${roomIndex + 1}/${totalRooms}`, 512, 200);

  // 分隔金線
  ctx.strokeStyle = 'rgba(217, 164, 65, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(160, 232);
  ctx.lineTo(864, 232);
  ctx.stroke();

  // 2–3 行下沉大展廳建築與密碼學導覽簡介
  ctx.fillStyle = '#dde4ef';
  ctx.font = '400 24px "Noto Sans TC", sans-serif';
  intro.lines.forEach((line, idx) => {
    ctx.fillText(line, 512, 274 + idx * 42);
  });

  // 窗外密碼史文物與時代地標導覽副標
  const relic = COURTYARD_CIPHER_RELICS[roomIndex % COURTYARD_CIPHER_RELICS.length];
  const landmarkSpec = CHAPTER_LANDMARK_SPECS.find((s) => s.chapter === chapter.index);
  if (relic) {
    ctx.fillStyle = '#f3cb74';
    ctx.font = '600 18px "Noto Sans TC", sans-serif';
    ctx.fillText(`窗外中庭：${relic.era} · ${relic.title}`, 512, 404);
  }
  if (landmarkSpec) {
    ctx.fillStyle = 'rgba(205, 217, 236, 0.85)';
    ctx.font = '400 16px "Noto Sans TC", sans-serif';
    ctx.fillText(
      `天際線遠景：${landmarkSpec.leftWingTitle} · ${landmarkSpec.title} · ${landmarkSpec.rightWingTitle}`,
      512,
      432,
    );
  }

  // 底部展間編號銘印
  ctx.fillStyle = 'rgba(217, 164, 65, 0.72)';
  ctx.font = '600 16px "IBM Plex Mono", sans-serif';
  ctx.fillText(`CIPHER MUSEUM GRAND HALL  ·  GALLERY ${chapter.levels[roomIndex]?.id ?? 'CUSTOM'}`, 512, 462);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export class MuseumGame {
  private container: HTMLElement;
  private cb: GameCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private raf = 0;
  private roomTextures: THREE.Texture[] = [];

  private chapter: ChapterDef | null = null;
  private rooms: RoomInstance[] = [];
  private levelIndex = 0;
  private level: PuzzleLevel | null = null;
  private input = '';
  private status: MachineStatus = 'idle';
  private focused: InteractKind = 'none';
  private hovered: InteractKind = 'none';
  private hoveredPropLabel = '';
  private canFocusInput = false;
  private attempts = 0;
  private levelElapsed = 0;
  private lastTimerPush = 0;
  private idleTimer = 0;
  private hintActive = false;
  private hintSent = false;
  private doorOpen = false;
  private overlayOpen = false;
  private chapterCompleteTriggered = false;

  // 攝影機、檢視縮放與密碼機聚焦平滑對準
  private yaw = 0;
  private pitch = -0.06;
  private baseEyeY = 1.6;
  private bobPhase = 0;
  private inspecting: 'none' | 'wall' | 'tool' | 'sign' | 'vista' = 'none';
  private inspectReturning = false;
  private vistaAligning = false;
  private focusAligning = false;
  private savedCamPos = new THREE.Vector3(0, 1.6, 1.55);
  private savedYaw = 0;
  private savedPitch = -0.06;
  private shakeTimer = 0;

  // 3D 彈出式機械鍵盤（附著於攝影機）
  private keyboard3d!: Keyboard3DRig;

  // 360° 3D 模型鑑賞室狀態
  private showcaseMode = false;
  private showcaseKind: ShowcaseKind = 'typewriter';
  private showcaseAutoRotate = true;
  private showcaseExploded = false;
  private showcaseExplodeMix = 0;
  private showcaseLighting: ShowcaseLightingMode = 'warm';
  private showcaseBasePositions = new Map<THREE.Object3D, THREE.Vector3>();
  private showcaseLastOffsets = new Map<THREE.Object3D, THREE.Vector3>();
  private showcaseKeyLight: THREE.PointLight | null = null;
  private showcaseRimLight: THREE.PointLight | null = null;
  private showcaseFillLight: THREE.PointLight | null = null;
  private showcaseYaw = 0.45;
  private showcasePitch = 0.34;
  private showcaseDist = 2.85;
  private showcaseDragging = false;
  private showcaseLastPtr = { x: 0, y: 0 };
  private showcaseTouchPts = new Map<number, { x: number; y: number }>();
  private showcasePinchDist = 0;
  private showcaseMachineRig: AnimatedMachineRig | null = null;
  private showcaseClockRig: GrandfatherClockRig | null = null;
  private showcaseDoorRig: VaultDoorRig | null = null;
  private showcaseDoorOpen = false;
  private showcaseDemoCounter = 0;
  private lastStepCount = 0;
  private isCustomMode = false;

  // 隨身手電筒與動態跟隨展間主燈（控制總點光源數以確保 WebGL 60FPS）
  private flashlightOn = false;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private activeDeskLight: THREE.PointLight | null = null;
  private activeChandelierLight: THREE.PointLight | null = null;
  private hallFollowLight: THREE.PointLight | null = null;

  // 中央序廳與玻璃外景
  private hubRig: HubRig | null = null;
  private hubOpen: boolean[] = [true, false, false, false, false, false, false, false, false];
  private hubSolvedCounts: number[] = CHAPTERS.map(() => 0);
  private hubSeen = new Set<number>();
  private hubInit = false;
  private hubNearKey = '';
  private hubEntering = false;
  private sceneryRig: HallSceneryRig | null = null;
  private resizeObserver: ResizeObserver | null = null;

  // 設定參數
  private sensitivity = 1.0;
  private reducedMotion = false;

  // 輸入與互動
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private interactables: THREE.Object3D[] = [];
  private roomGroup: THREE.Group | null = null;
  private dustPoints: THREE.Points | null = null;
  private towerRig: AstrolabeTowerRig | null = null;

  // 觸控與滑鼠拖曳視角狀態
  private moveAxis = { x: 0, z: 0 };
  private lookPointerId: number | null = null;
  private lastLook = { x: 0, y: 0 };
  private tapStart = { x: 0, y: 0, t: 0 };
  private lastTouchTapAt = -1000;
  private mouseDragPointerId: number | null = null;
  private mouseDragLast = { x: 0, y: 0 };
  private mouseDragged = false;
  private lastDragEndAt = -1000;

  constructor(container: HTMLElement, cb: GameCallbacks) {
    this.container = container;
    this.cb = cb;
    (window as unknown as Record<string, unknown>).__cipherGame = this;
    this.initRenderer();
    this.bindEvents();
    this.buildLobbyDiorama();
  }

  private get activeRoom(): RoomInstance | null {
    return this.rooms[this.levelIndex] ?? null;
  }

  debugState() {
    return {
      screen: this.showcaseMode ? 'showcase' : this.chapter ? 'level' : 'lobby',
      chapter: this.chapter?.index ?? 0,
      levelId: this.level?.id ?? '',
      currentRoomIndex: this.levelIndex,
      doorStates: this.rooms.map((r) => r.doorOpen),
      canFocusInput: this.canFocusInput,
      keyboard3dOpen: this.keyboard3d?.isOpen() ?? false,
      focused: this.focused,
      hovered: this.hovered,
      propLabel: this.hoveredPropLabel,
      input: this.input,
      interactables: this.interactables.length,
      status: this.status,
      doorOpen: this.doorOpen,
      inspecting: this.inspecting,
      flashlightOn: this.flashlightOn,
      showcaseKind: this.showcaseMode ? this.showcaseKind : null,
    };
  }

  applySettings(settings: GameSettings): void {
    this.sensitivity = settings.sensitivity;
    this.reducedMotion = settings.reducedMotion;
    if (this.camera) {
      this.camera.fov = settings.fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.renderer) {
      const cap = settings.quality === 'high' ? 2 : settings.quality === 'balanced' ? 1.25 : 1;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
      this.postfx?.setPixelRatio(this.renderer.getPixelRatio());
      this.bloomEnabled = settings.quality === 'high';
    }
    sfx.configure({
      sfxVolume: settings.sfxVolume,
      ambientVolume: settings.ambientVolume,
      muted: settings.muted,
    });
  }

  setOverlayOpen(open: boolean): void {
    this.overlayOpen = open;
    if (open) {
      this.keys.clear();
      this.mouseDragPointerId = null;
      this.mouseDragged = false;
      this.exitPointerLockSafe();
    }
  }

  private exitPointerLockSafe(): void {
    try {
      if (document.pointerLockElement) document.exitPointerLock?.();
    } catch {
      // ignore
    }
  }

  private initRenderer(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.domElement.tabIndex = 0;
    this.renderer.domElement.style.outline = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0e14);
    this.camera = new THREE.PerspectiveCamera(68, w / h, 0.08, 150);
    this.camera.position.set(0, this.baseEyeY, 1.55);
    this.camera.up.set(0, 1, 0);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    // 將攝影機加入場景以渲染掛載其上的 3D 彈出式機械鍵盤
    this.scene.add(this.camera);

    this.keyboard3d = new Keyboard3DRig();
    this.camera.add(this.keyboard3d.group);

    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x3a2c1e, 1.2);
    const ambient = new THREE.AmbientLight(0x9aa8ba, 0.78);
    const corridorDir = new THREE.DirectionalLight(0xffe7bd, 0.75);
    corridorDir.position.set(12, 16, 8);
    this.scene.add(hemi, ambient, corridorDir);
    this.disposeEnvironment = applyStudioEnvironment(this.renderer, this.scene);
    this.postfx = new PostFX(this.renderer, this.scene, this.camera, w, h);
    this.postfx.setPixelRatio(this.renderer.getPixelRatio());

    // 隨身手電筒 SpotLight
    this.flashlight = new THREE.SpotLight(0xfff1d0, 0, 14, Math.PI / 5.5, 0.5, 1.4);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    requestAnimationFrame(() => this.onResize());
    this.loop();
  }

  private onResize = (): void => {
    if (!this.renderer || !this.container) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.postfx?.setSize(w, h);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('click', this.onClick);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.addEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.addEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.renderer.domElement.style.touchAction = 'none';
  }

  // ---- 360° 3D 模型鑑賞室 ----

  enterShowcase(kind: ShowcaseKind = 'vault'): void {
    this.exitPointerLockSafe();
    this.keyboard3d.setOpen(false);
    this.chapter = null;
    this.level = null;
    this.rooms = [];
    this.showcaseMode = true;
    this.showcaseKind = kind;
    this.showcaseYaw = 0.45;
    this.showcasePitch = 0.34;
    this.showcaseDist = kind === 'clock' ? 3.55 : kind === 'door' ? 3.25 : 2.95;
    this.showcaseDragging = false;
    this.showcaseDoorOpen = false;
    this.buildShowcaseScene();
  }

  setShowcaseModel(kind: ShowcaseKind): void {
    this.showcaseKind = kind;
    this.showcaseDist = kind === 'clock' ? 3.55 : kind === 'door' ? 3.25 : 2.95;
    this.showcaseDoorOpen = false;
    if (this.showcaseMode) this.buildShowcaseScene();
  }

  setShowcaseCameraPreset(preset: ShowcaseCameraPreset): void {
    const baseDist = this.showcaseKind === 'clock' ? 3.55 : this.showcaseKind === 'door' ? 3.25 : 2.95;
    if (preset === 'iso') {
      this.showcaseYaw = 0.48;
      this.showcasePitch = 0.34;
      this.showcaseDist = baseDist;
    } else if (preset === 'front') {
      this.showcaseYaw = 0;
      this.showcasePitch = 0.16;
      this.showcaseDist = baseDist * 0.92;
    } else if (preset === 'top') {
      this.showcaseYaw = 0;
      this.showcasePitch = 1.12;
      this.showcaseDist = baseDist * 1.02;
    } else if (preset === 'macro') {
      this.showcaseYaw = 0.32;
      this.showcasePitch = 0.24;
      this.showcaseDist = 1.82;
    }
    sfx.click();
  }

  setShowcaseAutoRotate(on: boolean): void {
    this.showcaseAutoRotate = on;
  }

  setShowcaseExploded(exploded: boolean): void {
    this.showcaseExploded = exploded;
  }

  setShowcaseLighting(mode: ShowcaseLightingMode): void {
    this.showcaseLighting = mode;
    this.applyShowcaseLightingColors();
  }

  private applyShowcaseLightingColors(): void {
    const accent = SHOWCASE_ACCENTS[this.showcaseKind] ?? 0xd9a441;
    if (!this.showcaseKeyLight || !this.showcaseRimLight || !this.showcaseFillLight) return;
    if (this.showcaseLighting === 'blueprint') {
      this.showcaseKeyLight.color.setHex(0xcbe8ff);
      this.showcaseKeyLight.intensity = 5.0;
      this.showcaseRimLight.color.setHex(0x60a5fa);
      this.showcaseRimLight.intensity = 4.2;
      this.showcaseFillLight.color.setHex(0xe0f2fe);
      this.showcaseFillLight.intensity = 2.8;
      if (this.showcaseMode && this.scene.fog) this.scene.fog.color.setHex(0x071120);
    } else if (this.showcaseLighting === 'emerald') {
      this.showcaseKeyLight.color.setHex(0xd3fce8);
      this.showcaseKeyLight.intensity = 4.9;
      this.showcaseRimLight.color.setHex(0x38d9a9);
      this.showcaseRimLight.intensity = 4.4;
      this.showcaseFillLight.color.setHex(0xa7f3d0);
      this.showcaseFillLight.intensity = 2.6;
      if (this.showcaseMode && this.scene.fog) this.scene.fog.color.setHex(0x061410);
    } else if (this.showcaseLighting === 'violet') {
      this.showcaseKeyLight.color.setHex(0xe9d5ff);
      this.showcaseKeyLight.intensity = 5.1;
      this.showcaseRimLight.color.setHex(0xa855f7);
      this.showcaseRimLight.intensity = 4.5;
      this.showcaseFillLight.color.setHex(0x67e8f9);
      this.showcaseFillLight.intensity = 2.6;
      if (this.showcaseMode && this.scene.fog) this.scene.fog.color.setHex(0x0d0818);
    } else {
      this.showcaseKeyLight.color.setHex(0xffe6b8);
      this.showcaseKeyLight.intensity = 5.2;
      this.showcaseRimLight.color.setHex(accent);
      this.showcaseRimLight.intensity = 3.6;
      this.showcaseFillLight.color.setHex(0xa8c8f5);
      this.showcaseFillLight.intensity = 2.4;
      if (this.showcaseMode && this.scene.fog) this.scene.fog.color.setHex(0x0b0e14);
    }
  }

  triggerShowcaseDemo(): void {
    if (!this.showcaseMode) return;
    sfx.unlockAudio();
    if (this.showcaseKind === 'clock') {
      this.showcaseClockRig?.triggerChime();
      sfx.clockChime();
      return;
    }
    if (this.showcaseKind === 'door') {
      this.showcaseDoorOpen = !this.showcaseDoorOpen;
      sfx.door();
      if (this.showcaseDoorOpen) {
        sfx.statusLampGreen();
        sfx.doorSlideOpen();
      }
      return;
    }
    this.showcaseDemoCounter += 1;
    const baseCode = 65 + (this.showcaseDemoCounter * 3) % 26;
    this.showcaseMachineRig?.triggerKeystroke(baseCode);
    sfx.key(this.showcaseKind);
    window.setTimeout(() => {
      if (this.showcaseMode && this.showcaseKind !== 'clock' && this.showcaseKind !== 'door') {
        this.showcaseMachineRig?.triggerKeystroke(baseCode + 5);
        sfx.key(this.showcaseKind);
      }
    }, 170);
    window.setTimeout(() => {
      if (this.showcaseMode && this.showcaseKind !== 'clock' && this.showcaseKind !== 'door') {
        this.showcaseMachineRig?.triggerKeystroke(baseCode + 11);
        sfx.key(this.showcaseKind);
      }
    }, 340);
  }

  exitShowcase(): void {
    this.showcaseMode = false;
    this.showcaseDragging = false;
    this.showcaseTouchPts.clear();
    this.showcaseExploded = false;
    this.showcaseExplodeMix = 0;
    this.returnToLobby();
  }

  private buildShowcaseScene(): void {
    this.clearRoom();
    this.showcaseBasePositions.clear();
    this.showcaseLastOffsets.clear();
    this.showcaseExplodeMix = this.showcaseExploded ? 1 : 0;
    const group = this.roomGroup!;
    const accent = SHOWCASE_ACCENTS[this.showcaseKind] ?? 0xd9a441;
    this.scene.fog = new THREE.Fog(0x0b0e14, 7, 22);

    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(10, 48),
      new THREE.MeshStandardMaterial({ map: getMarbleFloorTexture(0x1a1e28, 4), roughness: 0.7, metalness: 0.14 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.26;
    group.add(floor);

    const pedestal = buildShowcasePedestal(accent);
    group.add(pedestal);

    let activeGroup: THREE.Group;
    if (this.showcaseKind === 'clock') {
      const rig = buildGrandfatherClock(accent);
      rig.group.position.set(0, 0, 0);
      rig.group.scale.setScalar(0.88);
      group.add(rig.group);
      this.showcaseClockRig = rig;
      activeGroup = rig.group;
    } else if (this.showcaseKind === 'door') {
      const rig = buildVaultDoor(accent);
      rig.group.position.set(0, 0.02, 0);
      rig.group.rotation.y = -Math.PI / 2;
      rig.group.scale.setScalar(0.76);
      rig.update(0.016, this.showcaseDoorOpen);
      group.add(rig.group);
      this.showcaseDoorRig = rig;
      activeGroup = rig.group;
    } else {
      const rig = buildHeroMachine(this.showcaseKind, accent);
      rig.group.position.set(0, 0.02, 0);
      rig.group.scale.setScalar(1.02);
      group.add(rig.group);
      this.showcaseMachineRig = rig;
      activeGroup = rig.group;
    }

    for (const child of activeGroup.children) {
      this.showcaseBasePositions.set(child, child.position.clone());
    }

    const hemiStudio = new THREE.HemisphereLight(0xf6e6c5, 0x1d2536, 1.15);
    const keyLight = new THREE.PointLight(0xffe6b8, 5.2, 18, 1.2);
    keyLight.position.set(2.5, 3.2, 2.8);
    const rimLight = new THREE.PointLight(accent, 3.6, 16, 1.25);
    rimLight.position.set(-2.8, 2.4, -2.4);
    const fillLight = new THREE.PointLight(0xa8c8f5, 2.4, 15, 1.3);
    fillLight.position.set(-1.6, 1.5, 3.2);
    this.showcaseKeyLight = keyLight;
    this.showcaseRimLight = rimLight;
    this.showcaseFillLight = fillLight;
    this.applyShowcaseLightingColors();
    group.add(hemiStudio, keyLight, rimLight, fillLight);

    this.addDustMotes(group, 8, 3.6, 0, 0);
  }

  // ---- 公開操作介面 ----

  setMoveAxis(x: number, z: number): void {
    this.moveAxis.x = Math.max(-1, Math.min(1, x));
    this.moveAxis.z = Math.max(-1, Math.min(1, z));
    // 移動自動退出密碼輸入並收回 3D 機械鍵盤
    if (this.focused === 'machine' && Math.hypot(this.moveAxis.x, this.moveAxis.z) > 0.15) {
      this.unfocus();
    }
  }

  focusMachine(): void {
    if (!this.level) return;
    this.exitPointerLockSafe();
    this.inspecting = 'none';
    this.inspectReturning = false;
    this.focused = 'machine';
    this.focusAligning = true;
    this.keyboard3d.setOpen(true);
    sfx.click();
    this.pushUI();
  }

  unfocus(): void {
    const changed = this.focused !== 'none' || this.keyboard3d.isOpen();
    this.focused = 'none';
    this.focusAligning = false;
    this.keyboard3d.setOpen(false);
    if (changed) {
      this.pushUI();
    }
  }

  focusTap(): void {
    this.raycastInteractable();
  }

  toggleFlashlight(): void {
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.intensity = this.flashlightOn ? 3.2 : 0;
    sfx.flashlight(this.flashlightOn);
    if (this.flashlightOn) this.cb.onFlashlightUsed?.();
    if (!this.chapter && !this.showcaseMode) {
      const [idxStr = '0', prevPrompt = ''] = this.hubNearKey.split('|');
      this.pushHubUI(prevPrompt, Number(idxStr) || 0);
    } else {
      this.pushUI();
    }
  }

  toggleInspect(target?: 'wall' | 'tool' | 'sign' | 'vista'): void {
    if (!this.level) return;
    const desired =
      target ??
      (this.hovered === 'tool'
        ? 'tool'
        : this.hovered === 'sign'
          ? 'sign'
          : this.hovered === 'vista'
            ? 'vista'
            : 'wall');
    if (this.inspecting === desired || (target === undefined && this.inspecting !== 'none')) {
      this.inspecting = 'none';
      this.vistaAligning = false;
      this.inspectReturning = true;
      sfx.click();
      this.pushUI();
      return;
    }
    if (desired === 'tool' && !this.level.toolWall) return;
    if (this.focused === 'machine') {
      this.keyboard3d.setOpen(false);
      this.focusAligning = false;
    }
    if (this.inspecting === 'none') {
      this.savedCamPos.copy(this.camera.position);
      this.savedYaw = this.yaw;
      this.savedPitch = this.pitch;
    }
    this.inspectReturning = false;
    this.vistaAligning = desired === 'vista';
    this.inspecting = desired;
    this.focused = desired;
    this.cb.onInspectUsed?.();
    if (desired === 'sign') {
      this.cb.onGlassSignRead?.();
    }
    sfx.click();
    this.pushUI();
  }

  private syncRoomStateFromActive(): void {
    const room = this.activeRoom;
    if (!room) return;
    room.input = this.input;
    room.status = this.status;
    room.attempts = this.attempts;
    room.elapsed = this.levelElapsed;
    room.doorOpen = this.doorOpen;
    room.hintActive = this.hintActive;
    room.hintSent = this.hintSent;
  }

  private switchActiveRoom(newIndex: number): void {
    if (!this.chapter || newIndex < 0 || newIndex >= this.rooms.length) return;
    if (newIndex === this.levelIndex && this.level === this.rooms[newIndex].level) return;

    const prevIndex = this.levelIndex;
    this.syncRoomStateFromActive();
    this.levelIndex = newIndex;
    const room = this.rooms[newIndex];
    this.level = room.level;
    this.input = room.input;
    this.status = room.status;
    this.attempts = room.attempts;
    this.levelElapsed = room.elapsed;
    this.lastTimerPush = Math.floor(room.elapsed);
    this.doorOpen = room.doorOpen;
    this.hintActive = room.hintActive;
    this.hintSent = room.hintSent;
    this.idleTimer = 0;

    this.cb.onRoomWalk?.(newIndex < prevIndex);

    if (this.focused === 'machine') {
      this.unfocus();
    } else {
      this.pushUI();
    }
  }

  setAnswerText(raw: string): void {
    if (!this.level) return;
    const maxLen = this.level.answer.length;
    const next = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, maxLen);
    if (next.length > this.input.length) {
      const ch = next[next.length - 1];
      this.activeRoom?.machineRig.triggerKeystroke(ch.charCodeAt(0));
      this.keyboard3d.pressKey(ch);
      sfx.key(this.level.machine);
    } else if (next.length < this.input.length) {
      this.keyboard3d.pressKey('DEL');
      sfx.backspace();
    }
    this.input = next;
    if (this.status === 'wrong') this.status = 'idle';
    this.idleTimer = 0;
    this.hintActive = false;
    this.syncRoomStateFromActive();
    this.pushUI();
  }

  typeChar(ch: string): void {
    this.appendChar(ch);
  }

  appendChar(ch: string): void {
    if (!this.level) return;
    const clean = ch.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;
    this.keyboard3d.pressKey(clean[0]);
    if (this.input.length >= this.level.answer.length) return;
    this.input += clean[0];
    if (this.status === 'wrong') this.status = 'idle';
    this.idleTimer = 0;
    this.hintActive = false;
    this.activeRoom?.machineRig.triggerKeystroke(clean.charCodeAt(0));
    sfx.key(this.level.machine);
    this.syncRoomStateFromActive();
    this.pushUI();
  }

  submitAnswer(): void {
    this.keyboard3d.pressKey('ENTER');
    this.pressButtonVisual('submit');
    this.submit();
  }

  backspace(): void {
    this.keyboard3d.pressKey('DEL');
    this.pressButtonVisual('back');
    if (this.input.length === 0) return;
    this.input = this.input.slice(0, -1);
    if (this.status === 'wrong') this.status = 'idle';
    sfx.backspace();
    this.syncRoomStateFromActive();
    this.pushUI();
  }

  clearInput(): void {
    this.keyboard3d.pressKey('CLR');
    this.pressButtonVisual('clear');
    if (this.input.length === 0) return;
    this.input = '';
    if (this.status === 'wrong') this.status = 'idle';
    sfx.backspace();
    this.syncRoomStateFromActive();
    this.pushUI();
  }

  private pressButtonVisual(action: string): void {
    const entry = this.activeRoom?.buttonMeshes.get(action);
    if (entry) entry.press = 1;
  }

  private handle3DKeyPress(label: string): void {
    sfx.keycapPress();
    window.setTimeout(() => sfx.keycapRelease(), 65);
    this.cb.on3DKeycapUsed?.();
    if (label === 'DEL') {
      this.backspace();
    } else if (label === 'CLR') {
      this.clearInput();
    } else if (label === 'ENTER') {
      this.submitAnswer();
    } else {
      this.appendChar(label);
    }
  }

  private raycastKeyboardAtClient(clientX: number, clientY: number): string | null {
    if (!this.keyboard3d.isOpen()) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    return this.keyboard3d.hitTest(this.raycaster);
  }

  // ---- 觸控、滑鼠與鍵盤事件 ----

  private onWheel = (e: WheelEvent): void => {
    if (!this.showcaseMode) return;
    e.preventDefault();
    this.showcaseDist = Math.max(1.65, Math.min(4.8, this.showcaseDist + e.deltaY * 0.0025));
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.overlayOpen) {
      sfx.unlockAudio();
      try {
        window.focus();
        this.renderer.domElement.focus({ preventScroll: true });
      } catch {
        // 忽略沙盒焦點限制
      }
    }
    if (this.showcaseMode) {
      this.showcaseTouchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.showcaseTouchPts.size === 2) {
        const pts = [...this.showcaseTouchPts.values()];
        this.showcasePinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.showcaseDragging = false;
      } else {
        this.showcaseDragging = true;
        this.showcaseLastPtr = { x: e.clientX, y: e.clientY };
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      if (
        e.button === 0 &&
        !this.overlayOpen &&
        (this.inspecting === 'none' || this.inspecting === 'vista') &&
        document.pointerLockElement !== this.renderer.domElement &&
        !this.raycastKeyboardAtClient(e.clientX, e.clientY)
      ) {
        this.mouseDragPointerId = e.pointerId;
        this.mouseDragLast = { x: e.clientX, y: e.clientY };
        this.mouseDragged = false;
      }
      return;
    }
    if (e.pointerType !== 'touch' || this.overlayOpen) return;
    if (this.lookPointerId === null) {
      this.lookPointerId = e.pointerId;
      this.lastLook = { x: e.clientX, y: e.clientY };
      this.tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.showcaseMode) {
      if (this.showcaseTouchPts.has(e.pointerId)) {
        this.showcaseTouchPts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.showcaseTouchPts.size === 2) {
        const pts = [...this.showcaseTouchPts.values()];
        const nextDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.showcasePinchDist > 8) {
          const delta = this.showcasePinchDist - nextDist;
          this.showcaseDist = Math.max(1.65, Math.min(4.8, this.showcaseDist + delta * 0.01));
        }
        this.showcasePinchDist = nextDist;
        return;
      }
      if (this.showcaseDragging) {
        const dx = e.clientX - this.showcaseLastPtr.x;
        const dy = e.clientY - this.showcaseLastPtr.y;
        this.showcaseLastPtr = { x: e.clientX, y: e.clientY };
        this.showcaseYaw -= dx * 0.008;
        this.showcasePitch = Math.max(0.08, Math.min(1.18, this.showcasePitch + dy * 0.006));
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.pointerId === this.mouseDragPointerId) {
      if (
        this.overlayOpen ||
        (this.inspecting !== 'none' && this.inspecting !== 'vista') ||
        document.pointerLockElement === this.renderer.domElement
      ) {
        this.mouseDragPointerId = null;
        this.mouseDragged = false;
        return;
      }
      const dx = e.clientX - this.mouseDragLast.x;
      const dy = e.clientY - this.mouseDragLast.y;
      if (!this.mouseDragged && Math.hypot(dx, dy) < 5) return;
      if (!this.mouseDragged) {
        this.mouseDragged = true;
        try {
          this.renderer.domElement.setPointerCapture?.(e.pointerId);
        } catch {
          // 忽略指標捕獲限制
        }
      }
      this.mouseDragLast = { x: e.clientX, y: e.clientY };
      this.inspectReturning = false;
      this.vistaAligning = false;
      this.focusAligning = false;
      this.yaw -= dx * 0.0042 * this.sensitivity;
      this.pitch -= dy * 0.0042 * this.sensitivity;
      const minP = this.inspecting === 'vista' ? -0.55 : -0.95;
      const maxP = this.inspecting === 'vista' ? 0.88 : 0.95;
      this.pitch = Math.max(minP, Math.min(maxP, this.pitch));
      return;
    }
    if (e.pointerType !== 'touch' || e.pointerId !== this.lookPointerId || this.overlayOpen) return;
    const dx = e.clientX - this.lastLook.x;
    const dy = e.clientY - this.lastLook.y;
    this.lastLook = { x: e.clientX, y: e.clientY };
    if (this.inspecting === 'none' || this.inspecting === 'vista') {
      this.inspectReturning = false;
      this.vistaAligning = false;
      this.focusAligning = false;
      this.yaw -= dx * 0.0042 * this.sensitivity;
      this.pitch -= dy * 0.0042 * this.sensitivity;
      const minP = this.inspecting === 'vista' ? -0.55 : -0.95;
      const maxP = this.inspecting === 'vista' ? 0.88 : 0.95;
      this.pitch = Math.max(minP, Math.min(maxP, this.pitch));
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.showcaseMode) {
      this.showcaseTouchPts.delete(e.pointerId);
      if (this.showcaseTouchPts.size < 2) {
        this.showcasePinchDist = 0;
      }
      if (this.showcaseTouchPts.size === 1) {
        const [rem] = this.showcaseTouchPts.values();
        this.showcaseDragging = true;
        this.showcaseLastPtr = { x: rem.x, y: rem.y };
      } else if (this.showcaseTouchPts.size === 0) {
        this.showcaseDragging = false;
      }
      return;
    }
    if (e.pointerType === 'mouse' && e.pointerId === this.mouseDragPointerId) {
      this.mouseDragPointerId = null;
      try {
        if (this.renderer.domElement.hasPointerCapture?.(e.pointerId)) {
          this.renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // 忽略
      }
      if (this.mouseDragged) this.lastDragEndAt = performance.now();
      this.mouseDragged = false;
      return;
    }
    if (e.pointerType !== 'touch') return;
    if (e.pointerId === this.lookPointerId) {
      this.lookPointerId = null;
      const moved = Math.hypot(e.clientX - this.tapStart.x, e.clientY - this.tapStart.y);
      const quick = performance.now() - this.tapStart.t < 320;
      if (moved < 14 && quick && !this.overlayOpen) {
        this.lastTouchTapAt = performance.now();
        sfx.unlockAudio();
        if (!this.chapter) {
          this.tryInteractHubDoorAtClient(e.clientX, e.clientY);
          return;
        }
        // 優先檢測 3D 彈出機械鍵盤的觸控點擊
        const keyHit = this.raycastKeyboardAtClient(e.clientX, e.clientY);
        if (keyHit) {
          this.handle3DKeyPress(keyHit);
          return;
        }
        this.raycastInteractable(e.clientX, e.clientY);
      }
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.showcaseMode && !this.overlayOpen) {
      if (e.code === 'ArrowLeft') {
        this.showcaseYaw -= 0.14;
        return;
      }
      if (e.code === 'ArrowRight') {
        this.showcaseYaw += 0.14;
        return;
      }
      if (e.code === 'ArrowUp') {
        this.showcasePitch = Math.min(1.18, this.showcasePitch + 0.08);
        return;
      }
      if (e.code === 'ArrowDown') {
        this.showcasePitch = Math.max(0.08, this.showcasePitch - 0.08);
        return;
      }
      if (e.code === 'Equal' || e.code === 'NumpadAdd') {
        this.showcaseDist = Math.max(1.65, this.showcaseDist - 0.2);
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
        this.showcaseDist = Math.min(4.8, this.showcaseDist + 0.2);
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.triggerShowcaseDemo();
        return;
      }
    }
    if (this.overlayOpen) return;
    const activeEl = document.activeElement;
    if (activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement) return;
    if (!this.chapter) {
      if (e.code === 'KeyL' && !e.repeat) {
        e.preventDefault();
        sfx.unlockAudio();
        this.toggleFlashlight();
        return;
      }
      // 序廳支援 WASD / 方向鍵步行與 Q / E 轉頭
      if (/^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/.test(e.code)) {
        e.preventDefault();
        sfx.unlockAudio();
        this.keys.add(e.code);
      }
      return;
    }

    if (e.code === 'Space') {
      e.preventDefault();
    }

    if (e.key === 'Escape') {
      if (this.inspecting !== 'none') {
        this.toggleInspect();
        return;
      }
      if (this.focused !== 'none' || this.keyboard3d.isOpen()) {
        this.unfocus();
        return;
      }
    }

    if (this.focused === 'door' && this.doorOpen && e.key === 'Enter') {
      this.advance();
      return;
    }

    // 密碼輸入模式：方向鍵或長按 WASD 自動退出並移動；單擊字母鍵直接打字並下壓 3D 鍵帽
    if (this.focused === 'machine') {
      const isArrow =
        e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight';
      const isHeldWasd =
        e.repeat && (e.code === 'KeyW' || e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD');
      if (isArrow || isHeldWasd) {
        this.unfocus();
        this.keys.add(e.code);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        this.submitAnswer();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        this.backspace();
        return;
      }
      if (e.key === 'Delete') {
        e.preventDefault();
        this.clearInput();
        return;
      }
      if (/^[a-zA-Z0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        this.appendChar(e.key);
        return;
      }
      return;
    }

    // 非打字狀態快捷鍵
    if (e.code === 'KeyF' && !e.repeat) {
      this.toggleInspect();
      return;
    }
    if (e.code === 'KeyV' && !e.repeat) {
      this.toggleInspect('vista');
      return;
    }
    if (e.code === 'KeyL' && !e.repeat) {
      this.toggleFlashlight();
      return;
    }
    if (e.code === 'KeyE' && !e.repeat && this.inspecting !== 'vista' && this.canFocusInput) {
      this.focusMachine();
      return;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.overlayOpen || this.showcaseMode || (this.inspecting !== 'none' && this.inspecting !== 'vista')) {
      this.keyboard3d.setHoveredKey(null);
      if (this.renderer.domElement.style.cursor) this.renderer.domElement.style.cursor = '';
      return;
    }
    if (document.pointerLockElement === this.renderer.domElement) {
      this.keyboard3d.setHoveredKey(null);
      if (this.renderer.domElement.style.cursor) this.renderer.domElement.style.cursor = '';
      this.inspectReturning = false;
      this.vistaAligning = false;
      this.focusAligning = false;
      this.yaw -= e.movementX * 0.0022 * this.sensitivity;
      this.pitch -= e.movementY * 0.0022 * this.sensitivity;
      const minP = this.inspecting === 'vista' ? -0.55 : -0.95;
      const maxP = this.inspecting === 'vista' ? 0.88 : 0.95;
      this.pitch = Math.max(minP, Math.min(maxP, this.pitch));
      return;
    }
    if (this.keyboard3d.isOpen()) {
      const hoverKey = this.raycastKeyboardAtClient(e.clientX, e.clientY);
      this.keyboard3d.setHoveredKey(hoverKey);
      this.renderer.domElement.style.cursor = hoverKey ? 'pointer' : '';
    } else if (this.renderer.domElement.style.cursor) {
      this.renderer.domElement.style.cursor = '';
    }
  };

  private tryInteractHubDoorAtClient(clientX: number, clientY: number): boolean {
    if (!this.hubRig || this.hubEntering) return false;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hits = this.raycaster.intersectObjects(this.hubRig.group.children, true);
    const hitDoor = hits.find((h) => h.distance <= 6.2 && typeof h.object.userData.hubDoorIndex === 'number');
    if (!hitDoor) return false;

    const dIdx = hitDoor.object.userData.hubDoorIndex as number;
    const door = this.hubRig.doors.find((d) => d.index === dIdx);
    if (!door) return false;
    if (door.open && door.progress >= 0.85) {
      this.hubEntering = true;
      this.keys.clear();
      this.moveAxis = { x: 0, z: 0 };
      sfx.door();
      this.cb.onEnterChapter?.(door.index);
      return true;
    }
    if (!door.open) {
      sfx.error();
      const msg =
        door.index <= 1
          ? `第 ${door.index} 章 · ${door.spec.name} · 大門緊閉`
          : `第 ${door.index} 章 · ${door.spec.name} · 大門緊閉（通關第 ${door.index - 1} 章後開啟）`;
      this.hubNearKey = `${door.index}|${msg}`;
      this.pushHubUI(msg, door.index);
      return true;
    }
    return false;
  }

  private onClick = (e: MouseEvent): void => {
    if (e.target !== this.renderer.domElement || this.overlayOpen || this.showcaseMode) return;
    if (performance.now() - this.lastTouchTapAt < 600) return;
    if (performance.now() - this.lastDragEndAt < 250) return;
    sfx.unlockAudio();
    if (!this.chapter) {
      if (this.tryInteractHubDoorAtClient(e.clientX, e.clientY)) return;
      try {
        if (document.pointerLockElement !== this.renderer.domElement) {
          const r = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
          r?.catch?.(() => undefined);
        }
      } catch {
        // headless 環境忽略
      }
      return;
    }
    sfx.startAmbient(this.chapter.index);

    // 若 3D 機械鍵盤已開啟，優先以滑鼠座標 Raycast 檢測 3D 實體按鍵
    if (this.keyboard3d.isOpen()) {
      const keyHit = this.raycastKeyboardAtClient(e.clientX, e.clientY);
      if (keyHit) {
        this.handle3DKeyPress(keyHit);
        return;
      }
      // 點擊鍵盤以外區域：檢查是否點中密碼台實體按鍵或退出輸入模式
      this.raycastInteractable(e.clientX, e.clientY);
      return;
    }

    try {
      if (document.pointerLockElement !== this.renderer.domElement && this.inspecting === 'none') {
        const result = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        result?.catch?.(() => undefined);
      }
    } catch {
      // headless 環境忽略
    }
    this.raycastInteractable(e.clientX, e.clientY);
  };

  private getCenterHit(): THREE.Object3D | null {
    if (this.interactables.length === 0) return null;
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    if (hits.length === 0) return null;
    // 只互動距離 5.8m 內的物件，避免跨展間誤觸
    if (hits[0].distance > 5.8) return null;
    return hits[0].object;
  }

  private getHitAtClient(clientX?: number, clientY?: number): THREE.Object3D | null {
    if (this.interactables.length === 0) return null;
    if (clientX !== undefined && clientY !== undefined && document.pointerLockElement !== this.renderer.domElement) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
        const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
        const hits = this.raycaster.intersectObjects(this.interactables, false);
        if (hits.length > 0 && hits[0].distance <= 5.8) return hits[0].object;
        return null;
      }
    }
    return this.getCenterHit();
  }

  private raycastInteractable(clientX?: number, clientY?: number): void {
    if (this.inspecting !== 'none') {
      this.toggleInspect();
      return;
    }
    const obj = this.getHitAtClient(clientX, clientY);
    if (obj) {
      const hitRoom = obj.userData.roomIndex as number | undefined;
      if (hitRoom !== undefined && hitRoom !== this.levelIndex) {
        this.switchActiveRoom(hitRoom);
      }
      const action = obj.userData.action as 'submit' | 'back' | 'clear' | undefined;
      if (action === 'submit') {
        this.submitAnswer();
        return;
      }
      if (action === 'back') {
        this.backspace();
        return;
      }
      if (action === 'clear') {
        this.clearInput();
        return;
      }
      const kind = (obj.userData.kind as InteractKind) ?? 'none';
      if (kind === 'prop') {
        (obj.userData.use as (() => void) | undefined)?.();
        return;
      }
      if (kind === 'machine') {
        this.focusMachine();
        return;
      }
      if (kind === 'wall' || kind === 'tool' || kind === 'sign' || kind === 'vista') {
        this.toggleInspect(kind);
        return;
      }
      if (kind === 'door') {
        const room = this.activeRoom;
        if (room?.doorOpen) {
          if (this.levelIndex + 1 >= this.rooms.length) {
            this.advance();
          } else {
            this.unfocus();
          }
          return;
        }
        this.focused = 'door';
        sfx.click();
        this.pushUI();
        return;
      }
    }

    if (this.focused === 'machine') {
      this.unfocus();
    } else if (this.focused !== 'none') {
      this.focused = 'none';
      this.pushUI();
    }
  }

  // ---- 場景與連通展間生命週期 ----

  returnToLobby(fromChapter = 0): void {
    this.exitPointerLockSafe();
    this.keyboard3d.setOpen(false);
    this.showcaseMode = false;
    this.isCustomMode = false;
    this.chapter = null;
    this.rooms = [];
    this.level = null;
    this.focused = 'none';
    this.hovered = 'none';
    this.canFocusInput = false;
    this.inspecting = 'none';
    this.inspectReturning = false;
    this.vistaAligning = false;
    this.focusAligning = false;
    this.input = '';
    this.status = 'idle';
    this.doorOpen = false;
    this.chapterCompleteTriggered = false;
    this.keys.clear();
    this.moveAxis = { x: 0, z: 0 };
    this.lookPointerId = null;
    this.mouseDragPointerId = null;
    this.mouseDragged = false;
    this.buildLobbyDiorama(fromChapter);
  }

  startChapter(chapter: ChapterDef, startLevelIndex = 0): void {
    this.showcaseMode = false;
    this.isCustomMode = false;
    this.lastStepCount = 0;
    this.chapter = chapter;
    this.chapterCompleteTriggered = false;
    const clamped = Math.max(0, Math.min(chapter.levels.length - 1, startLevelIndex));

    this.clearRoom();
    this.buildCorridorChapter(clamped);
    this.placePlayerInRoom(clamped);
    this.pushUI();
  }

  startCustomLevel(level: PuzzleLevel, palette?: ChapterDef['palette']): void {
    this.showcaseMode = false;
    this.isCustomMode = true;
    this.lastStepCount = 0;
    const defaultPalette: ChapterDef['palette'] = palette ?? {
      floor: 0x0e1824,
      wall: 0x162438,
      accent: 0x22d3ee,
      fog: 0x060e14,
      light: 0x99f6ff,
    };
    this.chapter = {
      index: 9,
      name: '工坊',
      subtitle: '館長特約工坊密室',
      era: 'CUSTOM ARCHIVE',
      palette: defaultPalette,
      machine: level.machine,
      levels: [level],
    };
    this.chapterCompleteTriggered = false;
    this.clearRoom();
    this.buildCorridorChapter(0);
    this.placePlayerInRoom(0);
    this.pushUI();
  }

  loadLevel(index: number): void {
    if (!this.chapter) return;
    const clamped = Math.max(0, Math.min(this.chapter.levels.length - 1, index));
    if (this.rooms.length !== this.chapter.levels.length) {
      this.clearRoom();
      this.buildCorridorChapter(clamped);
    } else {
      // 從星圖跳至第 clamped 展間時，確保前序展間皆保持綠燈開啟狀態以利自由往返
      for (let i = 0; i < clamped; i += 1) {
        this.rooms[i].doorOpen = true;
        this.rooms[i].openProgress = 1;
        this.rooms[i].status = 'ok';
        if (!this.rooms[i].input) this.rooms[i].input = this.rooms[i].level.answer;
      }
    }
    this.placePlayerInRoom(clamped);
    this.pushUI();
  }

  nextLevel(): void {
    this.advance();
  }

  private placePlayerInRoom(index: number): void {
    if (!this.chapter || !this.rooms[index]) return;
    this.syncRoomStateFromActive();
    this.levelIndex = index;
    const room = this.rooms[index];
    this.level = room.level;
    this.input = room.input;
    this.status = room.status;
    this.attempts = room.attempts;
    this.levelElapsed = room.elapsed;
    this.lastTimerPush = Math.floor(room.elapsed);
    this.doorOpen = room.doorOpen;
    this.hintActive = room.hintActive;
    this.hintSent = room.hintSent;
    this.idleTimer = 0;
    this.focused = 'none';
    this.hovered = 'none';
    this.inspecting = 'none';
    this.inspectReturning = false;
    this.vistaAligning = false;
    this.focusAligning = false;
    this.shakeTimer = 0;
    this.keyboard3d.setOpen(false);

    // 重置攝影機正對該展間題目牆與密碼機（同時清除 Z 軸翻滾角）
    this.camera.position.set(room.centerX, this.baseEyeY, 1.55);
    this.camera.up.set(0, 1, 0);
    this.yaw = 0;
    this.pitch = -0.06;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  /** 由 GameView 依存檔計算各章大門是否開啟與過樑 7 顆進度燈（index 0 對應第 1 章）。 */
  setHubDoors(flags: boolean[], solvedCounts?: number[]): void {
    const first = !this.hubInit;
    this.hubInit = true;
    this.hubOpen = CHAPTERS.map((_, i) => Boolean(flags[i]));
    if (solvedCounts) {
      this.hubSolvedCounts = CHAPTERS.map((_, i) => Math.max(0, Math.min(7, solvedCounts[i] ?? 0)));
    }
    if (first) this.hubOpen.forEach((f, i) => f && this.hubSeen.add(i + 1));
    if (this.hubRig) {
      this.hubOpen.forEach((f, i) => this.hubRig!.setOpen(i + 1, f, first));
      this.hubRig.setProgress(this.hubSolvedCounts);
      if (first) this.hubOpen.forEach((f, i) => f && this.hubSeen.add(i + 1));
    }
  }

  private buildLobbyDiorama(fromChapter = 0): void {
    this.clearRoom();
    this.hubEntering = false;
    this.hubNearKey = '';
    const group = this.roomGroup!;
    this.scene.fog = new THREE.Fog(0x101727, 18, 74);
    this.scene.environmentIntensity = 0.3;

    const specs = CHAPTERS.map((c) => ({
      index: c.index,
      name: c.name,
      subtitle: c.subtitle,
      accent: c.palette.accent,
    }));
    const animateNew = this.hubInit;
    const initial = specs.map((sp) => this.hubOpen[sp.index - 1] && (!animateNew || this.hubSeen.has(sp.index)));
    const pending = specs.filter((sp) => this.hubOpen[sp.index - 1] && !initial[sp.index - 1]).map((sp) => sp.index);
    const rig = buildHub(specs, initial);
    this.hubRig = rig;
    rig.setProgress(this.hubSolvedCounts);
    this.roomTextures.push(...rig.textures);
    group.add(rig.group);
    specs.forEach((sp) => this.hubOpen[sp.index - 1] && this.hubSeen.add(sp.index));
    if (pending.length > 0) {
      window.setTimeout(() => {
        if (this.hubRig !== rig) return;
        pending.forEach((i) => rig.setOpen(i, true));
        sfx.doorSlideOpen();
      }, 900);
    }

    const center = new THREE.PointLight(0xffe3b0, 3.4, 30, 1.25);
    center.position.set(0, HUB.wallH - 1.3, -6);
    const left = new THREE.PointLight(0xbcd0ff, 2.4, 26, 1.3);
    left.position.set(-9, HUB.wallH - 1.5, -12);
    const right = new THREE.PointLight(0xffd6a0, 2.4, 26, 1.3);
    right.position.set(9, HUB.wallH - 1.5, -12);
    group.add(center, left, right);
    const atmosphere = buildLobbyAtmosphere(specs.map((sp) => sp.accent));
    group.add(atmosphere.group);
    this.roomTextures.push(...atmosphere.textures);
    this.lobbyAtmosphere = atmosphere;
    this.addDustMotes(group, 26, HUB.wallH - 0.6, 0, -8);

    // 初始站位：大廳前方面向後牆；從展區返回時站在該章大門前、面向大廳
    this.camera.up.set(0, 1, 0);
    const door = rig.doors.find((d) => d.index === fromChapter);
    if (door) {
      this.camera.position.set(door.x + door.nx * 2.8, this.baseEyeY, door.z + door.nz * 2.8);
      this.yaw = Math.atan2(-door.nx, -door.nz);
    } else {
      this.camera.position.set(0, this.baseEyeY, 1.4);
      this.yaw = 0;
    }
    this.pitch = -0.03;
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    this.pushHubUI('', 0);
  }

  private pushHubUI(prompt: string, nearIndex: number): void {
    this.cb.onUI({
      screen: 'lobby',
      chapterIndex: 0,
      chapterName: '',
      chapterSubtitle: '',
      chapterEra: '',
      levelId: '',
      levelTitle: '',
      answerLabel: '',
      answerLength: 0,
      input: '',
      status: 'idle',
      prompt: '',
      levelIndex: 0,
      levelCount: 0,
      hint: false,
      focused: 'none',
      hovered: 'none',
      doorOpen: false,
      inspecting: 'none',
      flashlightOn: this.flashlightOn,
      elapsedSec: 0,
      isLastLevel: false,
      hubPrompt: prompt,
      hubNearIndex: nearIndex,
    });
  }

  /** 序廳碰撞：大廳邊界 + 門洞（僅已完全開啟的門可走入）。 */
  private isHubWalkable(x: number, z: number): boolean {
    const rig = this.hubRig;
    if (rig) {
      for (const d of rig.doors) {
        const dx = x - d.x;
        const dz = z - d.z;
        const depth = dx * d.nx + dz * d.nz;
        const lateral = dx * d.nz - dz * d.nx;
        if (Math.abs(lateral) < 1.9 && depth < 1.3) {
          return d.open && d.progress > 0.55 && Math.abs(lateral) < 0.78 && depth > 0.12;
        }
      }
    }
    const m = HUB.margin;
    return x > -HUB.halfW + m && x < HUB.halfW - m && z > HUB.backZ + m && z < HUB.frontZ - m;
  }

  private updateHub(dt: number, elapsed: number): void {
    const rig = this.hubRig;
    this.keyboard3d.update(dt, this.camera.aspect, this.reducedMotion);
    rig?.update(dt, elapsed);
    this.lobbyAtmosphere?.update(elapsed, this.reducedMotion);

    if (rig && !this.overlayOpen && !this.hubEntering) {
      const axisMag = Math.hypot(this.moveAxis.x, this.moveAxis.z);
      const speed = 3.3 * dt;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();
      let keyMoved = false;
      if (this.keys.has('KeyQ')) {
        this.yaw += 1.65 * dt;
      }
      if (this.keys.has('KeyE')) {
        this.yaw -= 1.65 * dt;
      }
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        move.add(forward);
        keyMoved = true;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        move.sub(forward);
        keyMoved = true;
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        move.add(right);
        keyMoved = true;
      }
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        move.sub(right);
        keyMoved = true;
      }
      if (axisMag > 0.05) {
        move.addScaledVector(right, this.moveAxis.x);
        move.addScaledVector(forward, this.moveAxis.z);
      }
      if (move.lengthSq() > 0.0001) {
        const mag = keyMoved ? 1 : Math.min(1, axisMag);
        move.normalize().multiplyScalar(speed * mag);
        const curX = this.camera.position.x;
        const curZ = this.camera.position.z;
        const nx = this.isHubWalkable(curX + move.x, curZ) ? curX + move.x : curX;
        const nz = this.isHubWalkable(nx, curZ + move.z) ? curZ + move.z : curZ;
        this.camera.position.x = nx;
        this.camera.position.z = nz;
        this.bobPhase += dt * 9.5;
        const stepIdx = Math.floor(this.bobPhase / Math.PI);
        if (stepIdx !== this.lastStepCount) {
          this.lastStepCount = stepIdx;
          sfx.footstep();
        }
        if (!this.reducedMotion) {
          this.camera.position.y = this.baseEyeY + Math.sin(this.bobPhase) * 0.024;
        }
      } else {
        this.camera.position.y += (this.baseEyeY - this.camera.position.y) * Math.min(1, dt * 8);
      }

      // 走入已開啟的大門 -> 進入該展區
      const cam = this.camera.position;
      for (const d of rig.doors) {
        if (!d.open || d.progress < 0.85) continue;
        const dx = cam.x - d.x;
        const dz = cam.z - d.z;
        const depth = dx * d.nx + dz * d.nz;
        const lateral = dx * d.nz - dz * d.nx;
        if (Math.abs(lateral) < 0.75 && depth < 0.62) {
          this.hubEntering = true;
          this.keys.clear();
          this.moveAxis = { x: 0, z: 0 };
          sfx.door();
          this.cb.onEnterChapter?.(d.index);
          return;
        }
      }

      // 準星附近的大門提示
      let nearIdx = 0;
      let prompt = '';
      let bestDist = 6.5;
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      for (const d of rig.doors) {
        const tx = d.x + d.nx * 0.6 - cam.x;
        const tz = d.z + d.nz * 0.6 - cam.z;
        const dist = Math.hypot(tx, tz);
        if (dist > bestDist || dist < 0.001) continue;
        if ((tx * fwd.x + tz * fwd.z) / dist < 0.62) continue;
        bestDist = dist;
        nearIdx = d.index;
        prompt = d.open
          ? `第 ${d.index} 章 · ${d.spec.name} · 走入發光的門即可進入`
          : d.index <= 1
            ? `第 ${d.index} 章 · ${d.spec.name} · 大門緊閉`
            : `第 ${d.index} 章 · ${d.spec.name} · 大門緊閉（通關第 ${d.index - 1} 章後開啟）`;
      }
      if (nearIdx === 0 && cam.z > -3.5 && fwd.z > 0.58) {
        if (cam.x < -3.6) {
          prompt = '南側西觀景落地窗 · 古埃及羅塞塔三語碑、美索不達米亞楔形泥板與波利比奧斯十炬台';
        } else if (cam.x > 3.6) {
          prompt = '南側東觀景落地窗 · 斯巴達密碼棒、秦漢陽陵銅虎符與阿爾貝蒂雙盤密碼日晷';
        } else {
          prompt = '南側全景觀景拱窗 · 聖書體方尖碑、吉薩雙金字塔烏爾塔廟與愛琴海漢塞烽火遙望';
        }
      }
      const key = `${nearIdx}|${prompt}`;
      if (key !== this.hubNearKey) {
        this.hubNearKey = key;
        this.pushHubUI(prompt, nearIdx);
      }
    }

    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    if (this.flashlightOn) {
      this.flashlight.position.copy(this.camera.position);
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
      this.flashlightTarget.position.copy(this.camera.position).addScaledVector(lookDir, 4);
    }
    this.animateDust(dt);
    this.renderFrame();
  }

  private clearRoom(): void {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      this.roomGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        } else if (obj instanceof THREE.Sprite) {
          obj.material.dispose();
        }
      });
    }
    for (const tex of this.roomTextures) tex.dispose();
    this.roomTextures = [];
    this.lobbyAtmosphere = null;
    this.chapterArchs = [];
    this.scene.environmentIntensity = 0.42;
    this.renderer.toneMappingExposure = DEFAULT_ATMOSPHERE.exposure;
    this.postfx?.setBloom(DEFAULT_ATMOSPHERE.bloomStrength, DEFAULT_ATMOSPHERE.bloomThreshold);
    this.interactables = [];
    this.rooms = [];
    this.towerRig = null;
    this.showcaseMachineRig = null;
    this.showcaseClockRig = null;
    this.showcaseDoorRig = null;
    this.showcaseTouchPts.clear();
    this.showcaseBasePositions.clear();
    this.showcaseLastOffsets.clear();
    this.showcaseKeyLight = null;
    this.showcaseRimLight = null;
    this.showcaseFillLight = null;
    this.dustPoints = null;
    this.activeDeskLight = null;
    this.activeChandelierLight = null;
    this.hallFollowLight = null;
    this.hubRig = null;
    this.sceneryRig = null;
    this.roomGroup = new THREE.Group();
    this.scene.add(this.roomGroup);
  }

  private addDustMotes(group: THREE.Group, spreadX: number, height: number, centerX: number, centerZ: number): void {
    const count = 160;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = centerX + (Math.random() - 0.5) * spreadX;
      positions[i * 3 + 1] = 0.25 + Math.random() * height;
      positions[i * 3 + 2] = centerZ + (Math.random() - 0.5) * 6.5;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const dc = document.createElement('canvas');
    dc.width = 64;
    dc.height = 64;
    const dctx = dc.getContext('2d')!;
    const dg = dctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    dg.addColorStop(0, 'rgba(255,235,185,1)');
    dg.addColorStop(0.45, 'rgba(255,220,145,0.45)');
    dg.addColorStop(1, 'rgba(255,220,145,0)');
    dctx.fillStyle = dg;
    dctx.fillRect(0, 0, 64, 64);
    const dustTex = new THREE.CanvasTexture(dc);
    this.roomTextures.push(dustTex);
    const mat = new THREE.PointsMaterial({
      color: 0xffe4a8,
      map: dustTex,
      size: 0.055,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    group.add(pts);
    this.dustPoints = pts;
  }

  /** 建構整章 7 間實體連通展間＋橫跨全章的中央下沉大展廳。 */
  private buildCorridorChapter(startUnlockedUpTo: number): void {
    if (!this.chapter) return;
    const p = this.chapter.palette;
    const group = this.roomGroup!;
    const count = this.chapter.levels.length;
    const corridorSpan = (count - 1) * ROOM_SPACING;
    const grandCenterX = corridorSpan / 2;
    const grandHallW = corridorSpan + BOOTH_W + 14;

    const atmos = chapterAtmosphere(this.chapter.index);
    this.scene.fog = new THREE.Fog(p.fog, atmos.fogNear, atmos.fogFar);
    this.renderer.toneMappingExposure = atmos.exposure;
    this.postfx?.setBloom(atmos.bloomStrength, atmos.bloomThreshold);

    // ---- 1. 橫跨全部展間的中央下沉溫室展廳（開放式後拱廊＋玻璃天窗，直通夜色庭園與城市外景） ----
    const hallFloorMat = new THREE.MeshStandardMaterial({
      map: getMarbleFloorTexture(dim(p.floor, 0.85).getHex(), Math.max(8, count * 2)),
      roughness: 0.78,
      metalness: 0.1,
    });
    const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(grandHallW, HALL_DEPTH), hallFloorMat);
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(grandCenterX, HALL_FLOOR, HALL_CENTER_Z);
    group.add(hallFloor);

    const hallWallMat = new THREE.MeshStandardMaterial({
      map: getWallPanelTexture(dim(p.wall, 0.82).getHex()),
      roughness: 0.9,
    });
    const hallWallH = WALL_H - HALL_FLOOR;
    const hallLeft = new THREE.Mesh(new THREE.PlaneGeometry(HALL_DEPTH, hallWallH), hallWallMat);
    hallLeft.rotation.y = Math.PI / 2;
    hallLeft.position.set(grandCenterX - grandHallW / 2, (WALL_H + HALL_FLOOR) / 2, HALL_CENTER_Z);
    const hallRight = hallLeft.clone();
    hallRight.rotation.y = -Math.PI / 2;
    hallRight.position.x = grandCenterX + grandHallW / 2;
    group.add(hallLeft, hallRight);

    // 觀景窗下緣連貫石質矮牆
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(corridorSpan + BOOTH_W, -HALL_FLOOR + 0.08, 0.24),
      stdMaterial(dim(p.wall, 0.78), 0.7),
    );
    curb.position.set(grandCenterX, HALL_FLOOR / 2, BOOTH_D / 2);
    group.add(curb);

    // 沿下沉大展廳排列羅馬古典柱
    const colMat = stdMaterial(dim(p.wall, 0.95), 0.78);
    const capMat = stdMaterial(p.accent, 0.45, 0.55);
    for (let i = 0; i <= count; i += 1) {
      const colX = -BOOTH_W / 2 + i * ROOM_SPACING - 1.1;
      for (const z of [6.8, 12.2]) {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, hallWallH - 0.36, 14), colMat);
        shaft.position.set(colX, (WALL_H + HALL_FLOOR) / 2, z);
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.22, 0.72), colMat);
        base.position.set(colX, HALL_FLOOR + 0.11, z);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.72), capMat);
        cap.position.set(colX, WALL_H - 0.09, z);
        group.add(shaft, base, cap);
      }
    }

    // 中央星盤塔＋沿大展廳分布的典藏展品群，讓每一間展間後窗皆有壯闊景深
    if (this.chapter.index === 6) {
      this.towerRig = buildAstrolabeTower(HALL_FLOOR, p.wall, p.accent);
      this.towerRig.group.position.set(grandCenterX, 0, HALL_CENTER_Z);
      group.add(this.towerRig.group);
    }
    const hallArch = buildHallArchitecture(this.chapter.index, {
      centerX: grandCenterX,
      floorY: HALL_FLOOR,
      ceilY: WALL_H,
      zNear: BOOTH_D / 2,
      zFar: HALL_BACK,
      accent: p.accent,
      wall: p.wall,
    });
    group.add(hallArch.group);
    this.roomTextures.push(...hallArch.textures);
    this.chapterArchs.push(hallArch);

    const exhibitAnchors = count >= 5 ? [0, grandCenterX, corridorSpan] : [grandCenterX];
    for (const ax of exhibitAnchors) {
      const ex = buildHallExhibits(HALL_FLOOR, p.wall, p.accent, this.chapter.index);
      ex.position.x = ax;
      group.add(ex);
    }

    // 玻璃外景：夜空拱窗、光束、旗幡、吊燈籠、胸像、天球儀、絲絨圍繩與螢火蟲
    const sceneryRig = buildHallScenery({
      centerX: grandCenterX,
      width: grandHallW,
      floorY: HALL_FLOOR,
      ceilY: WALL_H,
      frontZ: BOOTH_D / 2,
      backZ: HALL_BACK,
      accent: p.accent,
      light: p.light,
      wall: p.wall,
      chapter: this.chapter.index,
      chapterName: this.chapter.name,
      columnXs: Array.from({ length: count + 1 }, (_, i) => -BOOTH_W / 2 + i * ROOM_SPACING - 1.1),
      roomXs: this.chapter.levels.map((_, i) => i * ROOM_SPACING),
      roomSpan: ROOM_SPACING,
    });
    group.add(sceneryRig.group);
    this.roomTextures.push(...sceneryRig.textures);
    this.sceneryRig = sceneryRig;

    // 動態跟隨當前展間的 3 盞主光（維持總 PointLight 數量在 WebGL 安全範圍內）
    this.activeChandelierLight = new THREE.PointLight(p.light, 3.1, 16, 1.3);
    this.activeChandelierLight.position.set(startUnlockedUpTo * ROOM_SPACING, WALL_H - 0.72, 0);
    this.activeDeskLight = new THREE.PointLight(0xffe6b8, 2.0, 6.5, 1.4);
    this.activeDeskLight.position.set(startUnlockedUpTo * ROOM_SPACING, 1.85, -BOOTH_D / 2 + 1.2);
    this.hallFollowLight = new THREE.PointLight(p.light, 2.8, 24, 1.35);
    this.hallFollowLight.position.set(startUnlockedUpTo * ROOM_SPACING, 2.75, HALL_CENTER_Z - 1.2);
    group.add(this.activeChandelierLight, this.activeDeskLight, this.hallFollowLight);

    // ---- 2. 逐一建構全部 7 個連通展間與過道連廊 ----
    for (let i = 0; i < count; i += 1) {
      const preUnlocked = i < startUnlockedUpTo;
      const room = this.buildSingleRoom(i, preUnlocked);
      this.rooms.push(room);
      if (i + 1 < count) {
        this.buildConnectingVestibule(i);
      } else {
        this.buildFinalExitAlcove(i);
      }
    }

    this.addDustMotes(group, corridorSpan + BOOTH_W, WALL_H - 0.4, grandCenterX, 0);
  }

  private buildSideWallWithDoorway(
    x: number,
    facingRight: boolean,
    sideMat: THREE.MeshStandardMaterial,
    group: THREE.Group,
  ): void {
    const rotY = facingRight ? Math.PI / 2 : -Math.PI / 2;
    const doorMinZ = DOOR_Z - DOOR_W / 2; // 0.10
    const doorMaxZ = DOOR_Z + DOOR_W / 2; // 1.60

    // 前段牆（z: -BOOTH_D/2 .. doorMinZ）
    const frontLen = doorMinZ - -BOOTH_D / 2;
    const frontSeg = new THREE.Mesh(new THREE.PlaneGeometry(frontLen, WALL_H), sideMat);
    frontSeg.rotation.y = rotY;
    frontSeg.position.set(x, WALL_H / 2, -BOOTH_D / 2 + frontLen / 2);

    // 後段牆（z: doorMaxZ .. +BOOTH_D/2）
    const rearLen = BOOTH_D / 2 - doorMaxZ;
    const rearSeg = new THREE.Mesh(new THREE.PlaneGeometry(rearLen, WALL_H), sideMat);
    rearSeg.rotation.y = rotY;
    rearSeg.position.set(x, WALL_H / 2, doorMaxZ + rearLen / 2);

    // 門洞上方過樑牆（y: DOOR_H .. WALL_H）
    const lintelH = WALL_H - DOOR_H;
    const topSeg = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, lintelH), sideMat);
    topSeg.rotation.y = rotY;
    topSeg.position.set(x, DOOR_H + lintelH / 2, DOOR_Z);

    group.add(frontSeg, rearSeg, topSeg);
  }

  private buildConnectingVestibule(fromIndex: number): void {
    if (!this.chapter) return;
    const p = this.chapter.palette;
    const group = this.roomGroup!;
    const startX = fromIndex * ROOM_SPACING + BOOTH_W / 2;
    const len = ROOM_SPACING - BOOTH_W; // 2.2m
    const midX = startX + len / 2;

    const useParquet = this.chapter.index === 1 || this.chapter.index === 4;
    const floorTex = useParquet ? getParquetTexture(p.floor) : getMarbleFloorTexture(p.floor, 2);
    const vFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(len, DOOR_W + 0.12),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.08 }),
    );
    vFloor.rotation.x = -Math.PI / 2;
    vFloor.position.set(midX, 0.002, DOOR_Z);

    const vCeil = new THREE.Mesh(
      new THREE.PlaneGeometry(len, DOOR_W + 0.12),
      stdMaterial(dim(p.wall, 0.65), 0.9),
    );
    vCeil.rotation.x = Math.PI / 2;
    vCeil.position.set(midX, DOOR_H + 0.04, DOOR_Z);

    const wallMat = new THREE.MeshStandardMaterial({
      map: getWallPanelTexture(dim(p.wall, 0.9).getHex()),
      roughness: 0.88,
    });
    const frontSide = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_H + 0.06), wallMat);
    frontSide.position.set(midX, (DOOR_H + 0.06) / 2, DOOR_Z - DOOR_W / 2);
    const rearSide = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_H + 0.06), wallMat);
    rearSide.rotation.y = Math.PI;
    rearSide.position.set(midX, (DOOR_H + 0.06) / 2, DOOR_Z + DOOR_W / 2);

    // 下一展間入口側黃銅拱框與頂冠拱心石
    const brass = stdMaterial(p.accent, 0.34, 0.78);
    const destX = startX + len;
    const dJambL = new THREE.Mesh(new THREE.BoxGeometry(0.14, DOOR_H + 0.1, 0.12), brass);
    dJambL.position.set(destX, (DOOR_H + 0.1) / 2, DOOR_Z - DOOR_W / 2 - 0.06);
    const dJambR = dJambL.clone();
    dJambR.position.z = DOOR_Z + DOOR_W / 2 + 0.06;
    const dTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, DOOR_W + 0.24), brass);
    dTop.position.set(destX, DOOR_H + 0.07, DOOR_Z);
    const dKeystone = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.18, 0.24), brass);
    dKeystone.position.set(destX, DOOR_H + 0.13, DOOR_Z);

    // 過道頂部柔光燈條（自發光，無須額外 PointLight）
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(len - 0.4, 0.03, 0.18),
      new THREE.MeshStandardMaterial({
        color: 0xffefc7,
        emissive: p.accent,
        emissiveIntensity: 0.9,
        roughness: 0.3,
      }),
    );
    strip.position.set(midX, DOOR_H + 0.01, DOOR_Z);

    group.add(vFloor, vCeil, frontSide, rearSide, dJambL, dJambR, dTop, dKeystone, strip);
  }

  private buildFinalExitAlcove(lastIndex: number): void {
    if (!this.chapter) return;
    const p = this.chapter.palette;
    const group = this.roomGroup!;
    const startX = lastIndex * ROOM_SPACING + BOOTH_W / 2;
    const len = 2.0;
    const midX = startX + len / 2;

    const alcoveMat = stdMaterial(dim(p.wall, 0.6), 0.85, 0.18);
    const brass = stdMaterial(p.accent, 0.32, 0.82);
    const backGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(DOOR_W, DOOR_H),
      new THREE.MeshStandardMaterial({
        color: p.accent,
        emissive: p.accent,
        emissiveIntensity: 0.55,
        roughness: 0.4,
      }),
    );
    backGlow.rotation.y = -Math.PI / 2;
    backGlow.position.set(startX + len, DOOR_H / 2, DOOR_Z);

    // 終點門廊雙側黃銅柱墩與聖印環徽（零額外光源）
    for (const sz of [-1, 1]) {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.14, DOOR_H, 0.14), brass);
      pilaster.position.set(startX + len - 0.08, DOOR_H / 2, DOOR_Z + sz * (DOOR_W / 2 - 0.08));
      group.add(pilaster);
    }
    const sealRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.03, 12, 36), brass);
    sealRing.rotation.y = Math.PI / 2;
    sealRing.position.set(startX + len - 0.04, DOOR_H * 0.54, DOOR_Z);

    const aFloor = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_W), alcoveMat);
    aFloor.rotation.x = -Math.PI / 2;
    aFloor.position.set(midX, 0.002, DOOR_Z);
    const aCeil = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_W), alcoveMat);
    aCeil.rotation.x = Math.PI / 2;
    aCeil.position.set(midX, DOOR_H + 0.04, DOOR_Z);
    const aFront = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_H + 0.04), alcoveMat);
    aFront.position.set(midX, (DOOR_H + 0.04) / 2, DOOR_Z - DOOR_W / 2);
    const aRear = new THREE.Mesh(new THREE.PlaneGeometry(len, DOOR_H + 0.04), alcoveMat);
    aRear.rotation.y = Math.PI;
    aRear.position.set(midX, (DOOR_H + 0.04) / 2, DOOR_Z + DOOR_W / 2);

    group.add(backGlow, sealRing, aFloor, aCeil, aFront, aRear);
  }

  private buildSingleRoom(roomIdx: number, preUnlocked: boolean): RoomInstance {
    const chapter = this.chapter!;
    const level = chapter.levels[roomIdx];
    const p = chapter.palette;
    const group = this.roomGroup!;
    const cx = roomIdx * ROOM_SPACING;
    const accentHex = `#${p.accent.toString(16).padStart(6, '0')}`;
    const isLast = roomIdx + 1 >= chapter.levels.length;

    // 地板與格柵天花板
    const useParquet = chapter.index === 1 || chapter.index === 4;
    const floorTex = useParquet ? getParquetTexture(p.floor) : getMarbleFloorTexture(p.floor, 3);
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(BOOTH_W, BOOTH_D),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.72, metalness: 0.08 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0, 0);
    group.add(floor);

    const boothCeil = new THREE.Mesh(
      new THREE.PlaneGeometry(BOOTH_W, BOOTH_D),
      stdMaterial(dim(p.wall, 0.72), 0.92),
    );
    boothCeil.rotation.x = Math.PI / 2;
    boothCeil.position.set(cx, WALL_H, 0);
    group.add(boothCeil);

    const boothArch = buildBoothArchitecture(chapter.index, { accent: p.accent, wall: p.wall, light: p.light });
    boothArch.group.position.x = cx;
    group.add(boothArch.group);
    this.roomTextures.push(...boothArch.textures);
    this.chapterArchs.push(boothArch);
    for (const it of boothArch.interactives) {
      it.hit.userData.kind = 'prop';
      it.hit.userData.propLabel = it.label;
      it.hit.userData.use = it.use;
      it.hit.userData.roomIndex = roomIdx;
      this.interactables.push(it.hit);
    }

    const beamMat = stdMaterial(dim(p.wall, 0.55), 0.85, 0.12);
    for (const offset of [-1.8, 0, 1.8]) {
      const bx = new THREE.Mesh(new THREE.BoxGeometry(BOOTH_W, 0.12, 0.14), beamMat);
      bx.position.set(cx, WALL_H - 0.06, offset);
      const bz = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, BOOTH_D), beamMat);
      bz.position.set(cx + offset, WALL_H - 0.06, 0);
      group.add(bx, bz);
    }

    // ---- 1. 題目展示牆 ----
    const wallTex = makePuzzleWallTexture(level, accentHex);
    this.roomTextures.push(wallTex);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 2.04),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.68 }),
    );
    board.position.set(cx, 2.12, -BOOTH_D / 2 + 0.06);
    board.userData.kind = 'wall';
    board.userData.roomIndex = roomIdx;
    group.add(board);
    this.interactables.push(board);

    const frameMat = stdMaterial(p.accent, 0.34, 0.76);
    const fTop = new THREE.Mesh(new THREE.BoxGeometry(4.68, 0.09, 0.14), frameMat);
    fTop.position.set(cx, 3.16, -BOOTH_D / 2 + 0.08);
    const fBot = fTop.clone();
    fBot.position.y = 1.08;
    const fLeft = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.16, 0.14), frameMat);
    fLeft.position.set(cx - 2.3, 2.12, -BOOTH_D / 2 + 0.08);
    const fRight = fLeft.clone();
    fRight.position.x = cx + 2.3;
    const picLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.04, 14), frameMat);
    picLamp.rotation.z = Math.PI / 2;
    picLamp.position.set(cx, 3.16, -BOOTH_D / 2 + 0.34);
    const picWashBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.92, 0.018, 0.024),
      new THREE.MeshStandardMaterial({ color: 0xffe4aa, emissive: 0xffd27a, emissiveIntensity: 0.9, roughness: 0.2 }),
    );
    picWashBar.position.set(cx, 3.13, -BOOTH_D / 2 + 0.34);
    for (const sx of [-0.36, 0.36]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.28, 10), frameMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(cx + sx, 3.16, -BOOTH_D / 2 + 0.2);
      group.add(arm);
    }
    group.add(fTop, fBot, fLeft, fRight, picLamp, picWashBar);

    // ---- 2. 精雕 3D 密碼機與互動操作台 ----
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x261c15, roughness: 0.65, metalness: 0.15 });
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 1.35), deskMat);
    deskTop.position.set(cx, 0.68, -BOOTH_D / 2 + 0.85);
    group.add(deskTop);
    for (const sx of [-1.25, 1.25]) {
      for (const sz of [-0.52, 0.52]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.1), deskMat);
        leg.position.set(cx + sx, 0.34, -BOOTH_D / 2 + 0.85 + sz);
        group.add(leg);
      }
    }

    const deskProps = buildDeskCuratorProps(p.accent);
    deskProps.position.set(cx, 0.73, -BOOTH_D / 2 + 0.85);
    group.add(deskProps);

    const vitrine = buildRoomCornerVitrine(p.accent, roomIdx);
    vitrine.position.set(cx + 2.38, 0, -2.35);
    vitrine.rotation.y = -0.38;
    group.add(vitrine);

    const machineRig = buildHeroMachine(level.machine, p.accent);
    machineRig.group.position.set(cx, 0.73, -BOOTH_D / 2 + 0.72);
    machineRig.group.scale.setScalar(0.68);
    group.add(machineRig.group);

    const machineProxy = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.3, 1.35),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    machineProxy.position.set(cx, 1.05, -BOOTH_D / 2 + 0.88);
    machineProxy.userData.kind = 'machine';
    machineProxy.userData.roomIndex = roomIdx;
    group.add(machineProxy);
    this.interactables.push(machineProxy);

    // 3D 傾斜答案字磚槽架
    const answerLen = level.answer.length;
    const slotSpacing = answerLen > 9 ? 0.21 : 0.26;
    const slotW = answerLen > 9 ? 0.18 : 0.22;
    const rackW = Math.max(answerLen * slotSpacing + 0.24, 1.7);
    const rackZ = -BOOTH_D / 2 + 1.36;

    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(rackW, 0.1, 0.36), stdMaterial(0x1b1f27, 0.5, 0.45));
    rackBase.position.set(cx, 0.78, rackZ);
    rackBase.rotation.x = 0.22;
    group.add(rackBase);

    const answerTiles: RoomInstance['answerTiles'] = [];
    const startX = -((answerLen - 1) * slotSpacing) / 2;
    const slotMat = new THREE.MeshStandardMaterial({ color: 0x0f1218, roughness: 0.9 });
    for (let i = 0; i < answerLen; i += 1) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.22, 0.05), slotMat);
      slot.position.set(cx + startX + i * slotSpacing, 0.92, rackZ - 0.03);
      slot.rotation.x = -0.25;
      group.add(slot);

      const tileMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: p.accent,
        emissiveIntensity: 0.15,
        roughness: 0.42,
        metalness: 0.22,
      });
      const tile = new THREE.Mesh(new THREE.BoxGeometry(slotW - 0.02, 0.2, 0.045), tileMat);
      tile.position.set(cx + startX + i * slotSpacing, 0.93, rackZ + 0.01);
      tile.rotation.x = -0.25;
      tile.visible = false;
      group.add(tile);
      answerTiles.push({ mesh: tile, baseY: 0.93, pop: 0, lastKey: '' });
    }

    // 桌上 3 顆實體機械按鍵
    const buttonMeshes: RoomInstance['buttonMeshes'] = new Map();
    const mkButton = (
      mainLabel: string,
      subLabel: string,
      action: 'clear' | 'back' | 'submit',
      xOffset: number,
      bgHex: string,
      accentBtnHex: string,
    ) => {
      const tex = makeButtonCapTexture(mainLabel, subLabel, bgHex, accentBtnHex);
      this.roomTextures.push(tex);
      const sideMat = stdMaterial(0x1e222a, 0.5, 0.5);
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.2 });
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.09, 0.2),
        [sideMat, sideMat, topMat, sideMat, topMat, sideMat],
      );
      btn.position.set(cx + xOffset, 0.78, rackZ + 0.04);
      btn.rotation.x = 0.22;
      btn.userData.action = action;
      btn.userData.roomIndex = roomIdx;

      const proxy = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.28, 0.34),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      proxy.position.copy(btn.position);
      proxy.userData.action = action;
      proxy.userData.roomIndex = roomIdx;
      group.add(btn, proxy);
      this.interactables.push(proxy);
      buttonMeshes.set(action, { mesh: btn, baseY: 0.78, press: 0 });
    };

    const edge = rackW / 2 + 0.24;
    mkButton('DEL', '退格', 'back', -edge, '#332515', '#e6b252');
    mkButton('CLR', '清除', 'clear', -edge - 0.42, '#2d1c1e', '#f87171');
    mkButton('ENTER', '提交', 'submit', edge, '#152e22', '#4ade80');

    // ---- 3. 後牆全景觀景玻璃（零遮擋＋vista 互動）＋窗前斜置黃銅導覽講台與扶手 ----
    const glassH = WALL_H - HALL_FLOOR;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(BOOTH_W, glassH),
      new THREE.MeshStandardMaterial({
        color: 0xbfe0ea,
        transparent: true,
        opacity: 0.14,
        roughness: 0.06,
        metalness: 0.15,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    glass.position.set(cx, (WALL_H + HALL_FLOOR) / 2, BOOTH_D / 2);
    glass.renderOrder = 5;
    glass.userData.kind = 'vista';
    glass.userData.roomIndex = roomIdx;
    group.add(glass);
    this.interactables.push(glass);

    const mullionMat = stdMaterial(0x3a4656, 0.45, 0.65);
    for (const mx of [-BOOTH_W / 2, -BOOTH_W / 6, BOOTH_W / 6, BOOTH_W / 2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, glassH, 0.08), mullionMat);
      bar.position.set(cx + mx, (WALL_H + HALL_FLOOR) / 2, BOOTH_D / 2);
      group.add(bar);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(BOOTH_W, 0.09, 0.09), mullionMat);
    topBar.position.set(cx, WALL_H - 0.045, BOOTH_D / 2);
    group.add(topBar);

    // 窗前低矮斜置黃銅導覽講台（保留上方 y = 0.95..3.35 玻璃視野 100% 通透見景）
    const lecternZ = BOOTH_D / 2 - 0.34;
    const lecternFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 18), frameMat);
    lecternFoot.position.set(cx, 0.025, lecternZ);
    const lecternPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.76, 14), frameMat);
    lecternPost.position.set(cx, 0.38, lecternZ);
    group.add(lecternFoot, lecternPost);

    const lecternTop = new THREE.Group();
    lecternTop.position.set(cx, 0.8, lecternZ);
    lecternTop.rotation.set(-0.46, Math.PI, 0, 'YXZ');
    group.add(lecternTop);

    const signTex = makeRearGlassSignageTexture(chapter, roomIdx, chapter.levels.length, accentHex);
    this.roomTextures.push(signTex);
    const signW = 1.46;
    const signH = 0.66;
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.36,
      roughness: 0.28,
      metalness: 0.15,
    });
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(signW, signH), signMat);
    signBoard.position.set(0, 0, 0.022);
    signBoard.userData.kind = 'sign';
    signBoard.userData.roomIndex = roomIdx;
    const signBack = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.07, signH + 0.07, 0.032), frameMat);
    lecternTop.add(signBack, signBoard);
    this.interactables.push(signBoard);

    // 兩側低矮黃銅觀景扶手欄杆（位於視野下方，毫不遮擋窗景）
    const railZ = BOOTH_D / 2 - 0.16;
    for (const sx of [-1.85, 1.85]) {
      const railBar = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.045, 0.045), frameMat);
      railBar.position.set(cx + sx, 0.92, railZ);
      group.add(railBar);
      for (const px of [-0.72, 0.72]) {
        const railPost = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.92, 10), frameMat);
        railPost.position.set(cx + sx + px, 0.46, railZ);
        group.add(railPost);
      }
    }

    // ---- 4. 吊燈與落地擺鐘 ----
    const chandelier = buildLightweightChandelier(WALL_H, p.accent);
    chandelier.position.x = cx;
    group.add(chandelier);

    let clockRig: GrandfatherClockRig | null = null;
    if (roomIdx === 0 || isLast) {
      clockRig = buildGrandfatherClock(p.accent);
      clockRig.group.position.set(cx + 2.52, 0, 2.28);
      clockRig.group.rotation.y = -Math.PI * 0.78;
      group.add(clockRig.group);
    }

    // ---- 5. 隔間護牆板（左右門洞實體連通）與四角立柱 ----
    const sideMat = new THREE.MeshStandardMaterial({
      map: getWallPanelTexture(p.wall),
      roughness: 0.88,
    });
    if (roomIdx === 0) {
      const solidLeft = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_D, WALL_H), sideMat);
      solidLeft.rotation.y = Math.PI / 2;
      solidLeft.position.set(cx - BOOTH_W / 2, WALL_H / 2, 0);
      group.add(solidLeft);
    } else {
      this.buildSideWallWithDoorway(cx - BOOTH_W / 2, true, sideMat, group);
    }
    this.buildSideWallWithDoorway(cx + BOOTH_W / 2, false, sideMat, group);

    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_W, WALL_H), sideMat);
    frontWall.position.set(cx, WALL_H / 2, -BOOTH_D / 2);
    group.add(frontWall);

    const cornerMat = stdMaterial(dim(p.wall, 0.78), 0.82);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.24, WALL_H, 0.24), cornerMat);
        col.position.set(cx + sx * (BOOTH_W / 2 - 0.12), WALL_H / 2, sz * (BOOTH_D / 2 - 0.12));
        group.add(col);
      }
    }

    // ---- 6. 左側工具牆（置於前左牆 z = -1.45，完全避開 z = 0.85 連通門洞） ----
    if (level.toolWall) {
      const toolCanvas = document.createElement('canvas');
      toolCanvas.width = 1024;
      toolCanvas.height = 640;
      drawToolWall(toolCanvas, {
        kind: level.toolWall.kind,
        title: level.toolWall.title,
        data: level.toolWall.data,
        ciphertext: level.ciphertext,
      });
      const toolTex = new THREE.CanvasTexture(toolCanvas);
      toolTex.anisotropy = 8;
      toolTex.colorSpace = THREE.SRGBColorSpace;
      this.roomTextures.push(toolTex);

      const toolZ = -1.45;
      const tool = new THREE.Mesh(
        new THREE.PlaneGeometry(2.55, 1.62),
        new THREE.MeshStandardMaterial({ map: toolTex, roughness: 0.8 }),
      );
      tool.rotation.y = Math.PI / 2;
      tool.position.set(cx - BOOTH_W / 2 + 0.06, 1.68, toolZ);
      tool.userData.kind = 'tool';
      tool.userData.roomIndex = roomIdx;

      const toolFrame = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.76, 2.7), frameMat);
      toolFrame.position.set(cx - BOOTH_W / 2 + 0.02, 1.68, toolZ);
      group.add(tool, toolFrame);
      this.interactables.push(tool);
    }

    // ---- 7. 右側連通保險庫大門＋紅綠狀態指示燈 ----
    const doorRig = buildCorridorDoor(p.accent, isLast);
    doorRig.group.position.set(cx + BOOTH_W / 2 - 0.02, 0, DOOR_Z);
    doorRig.update(preUnlocked ? 1 : 0, preUnlocked, 0);
    group.add(doorRig.group);

    const doorProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, DOOR_H, DOOR_W),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    doorProxy.position.set(cx + BOOTH_W / 2 - 0.14, DOOR_H / 2, DOOR_Z);
    doorProxy.userData.kind = 'door';
    doorProxy.userData.roomIndex = roomIdx;
    group.add(doorProxy);
    this.interactables.push(doorProxy);

    return {
      index: roomIdx,
      centerX: cx,
      level,
      input: preUnlocked ? level.answer : '',
      status: preUnlocked ? 'ok' : 'idle',
      attempts: 0,
      elapsed: 0,
      doorOpen: preUnlocked,
      openProgress: preUnlocked ? 1 : 0,
      hintActive: false,
      hintSent: false,
      solvedNotified: preUnlocked,
      machineRig,
      doorRig,
      clockRig,
      answerTiles,
      buttonMeshes,
    };
  }

  private submit(): void {
    const room = this.activeRoom;
    if (!this.level || !this.chapter || !room) return;
    this.attempts += 1;
    if (normalize(this.input) === normalize(this.level.answer)) {
      this.status = 'ok';
      this.doorOpen = true;
      room.doorOpen = true;
      room.status = 'ok';
      room.input = this.input;
      sfx.ok();
      sfx.statusLampGreen();
      sfx.door();
      sfx.doorSlideOpen();
      sfx.clockChime();
      room.clockRig?.triggerChime();

      // 解鎖成功後收回 3D 鍵盤，讓玩家清楚看見大門紅燈轉綠並緩慢開啟
      this.focused = 'none';
      this.focusAligning = false;
      this.keyboard3d.setOpen(false);

      if (!room.solvedNotified) {
        room.solvedNotified = true;
        const elapsedSec = Math.max(1, Math.round(this.levelElapsed));
        if (this.isCustomMode) {
          this.cb.onCustomSolved?.(this.level.id, elapsedSec, this.attempts);
        } else {
          this.cb.onSolved(this.level.id, this.chapter.index, this.levelIndex, this.level.answer, {
            timeSec: elapsedSec,
            attempts: this.attempts,
            codexUnlockId: this.level.codexUnlockId,
          });
        }
      }
    } else {
      this.status = 'wrong';
      this.shakeTimer = this.reducedMotion ? 0 : 0.28;
      sfx.error();
    }
    this.syncRoomStateFromActive();
    this.pushUI();
  }

  advance(): void {
    if (!this.chapter) return;
    if (this.levelIndex + 1 < this.chapter.levels.length) {
      sfx.door();
      this.loadLevel(this.levelIndex + 1);
    } else if (!this.chapterCompleteTriggered) {
      this.chapterCompleteTriggered = true;
      sfx.ok();
      this.unfocus();
      this.exitPointerLockSafe();
      if (this.isCustomMode) {
        this.returnToLobby();
      } else {
        this.cb.onChapterComplete(this.chapter.index);
      }
    }
  }

  private pushUI(): void {
    if (!this.level || !this.chapter) return;
    const isLastLevel = this.levelIndex + 1 >= this.chapter.levels.length;
    const relic = COURTYARD_CIPHER_RELICS[this.levelIndex % COURTYARD_CIPHER_RELICS.length];
    const landmarkSpec = CHAPTER_LANDMARK_SPECS.find((s) => s.chapter === this.chapter!.index);
    const vistaPrompt = relic
      ? `窗外中庭：${relic.era} · ${relic.title}${
          landmarkSpec ? `｜遠景：${landmarkSpec.leftWingTitle} · ${landmarkSpec.title} · ${landmarkSpec.rightWingTitle}` : ''
        } · 拖曳或 Q/E 環視 · V / Esc 返回`
      : '全景觀景窗模式 · 拖曳或 Q/E 環視玻璃外景與夜空 · 按 V / Esc 或點擊返回';
    const prompt =
      this.inspecting !== 'none'
        ? this.inspecting === 'vista'
          ? vistaPrompt
          : this.inspecting === 'sign'
            ? '窗前展覽資訊牌檢視中 · 按 F / Esc 或點擊畫面返回'
            : '近距離檢視中 · 按 F / Esc 或點擊畫面返回'
        : this.focused === 'machine'
          ? '密碼輸入中 · 點擊 3D 鍵盤或直接打字，移動即可收回鍵盤'
          : this.doorOpen
            ? this.isCustomMode
              ? '密室已開啟 · 步行穿過右側開啟大門返回工坊或大廳'
              : isLastLevel
                ? '綠燈已亮 · 步行穿過右側開啟大門完成本章節'
                : '綠燈已亮 · 步行穿過右側開啟大門前往下一展間（可自由回溯）'
            : this.canFocusInput
              ? '準星已對準密碼機 · 點擊或按 E 展開 3D 機械鍵盤'
              : '對準密碼機輸入密碼 · 點擊展示牆近看 · Tab 開啟工作台';

    this.cb.onUI({
      screen: 'level',
      chapterIndex: this.chapter.index,
      chapterName: this.chapter.name,
      chapterSubtitle: this.chapter.subtitle,
      chapterEra: this.chapter.era,
      levelId: this.level.id,
      levelTitle: this.level.title,
      answerLabel: this.level.answerLabel,
      answerLength: this.level.answer.length,
      input: this.input,
      status: this.status,
      prompt,
      toolWallTitle: this.level.toolWall?.title,
      levelIndex: this.levelIndex,
      levelCount: this.chapter.levels.length,
      hint: this.hintActive,
      focused: this.focused,
      hovered: this.hovered,
      propLabel: this.hoveredPropLabel,
      doorOpen: this.doorOpen,
      inspecting: this.inspecting,
      flashlightOn: this.flashlightOn,
      elapsedSec: Math.floor(this.levelElapsed),
      isLastLevel,
      canFocusInput: this.canFocusInput,
      currentRoomIndex: this.levelIndex,
      doorStates: this.rooms.map((r) => r.doorOpen),
      keyboard3dOpen: this.keyboard3d.isOpen(),
      isCustomLevel: this.isCustomMode,
    });
  }

  /** 判斷座標 (x, z) 是否在合法可步行區域（展間內部或已開啟大門之連通廊道）。 */
  private isWalkablePosition(x: number, z: number): boolean {
    const count = this.rooms.length;
    if (count === 0) return false;

    const minX = -2.55;
    const maxX = (count - 1) * ROOM_SPACING + 2.55;
    if (x < minX || x > maxX) return false;

    // 1. 檢查是否位於任一展間內部安全範圍
    for (let i = 0; i < count; i += 1) {
      const cx = this.rooms[i].centerX;
      if (x >= cx - 2.55 && x <= cx + 2.55) {
        return z >= -1.05 && z <= 2.55;
      }
    }

    // 2. 否則必位於相鄰兩展間的連通廊道內：僅當左側展間門已解鎖且開啟至可通行程度時允許通過
    for (let i = 0; i < count - 1; i += 1) {
      const leftBound = this.rooms[i].centerX + 2.55;
      const rightBound = this.rooms[i + 1].centerX - 2.55;
      if (x > leftBound && x < rightBound) {
        const passable = this.rooms[i].doorOpen && this.rooms[i].openProgress >= 0.45;
        if (!passable) return false;
        return z >= DOOR_Z - 0.44 && z <= DOOR_Z + 0.44;
      }
    }

    return false;
  }

  private computeCanFocusInput(): boolean {
    if (this.overlayOpen || this.inspecting !== 'none' || !this.activeRoom) return false;
    if (
      this.hovered === 'machine' ||
      this.hovered === 'submit' ||
      this.hovered === 'back' ||
      this.hovered === 'clear'
    ) {
      return true;
    }
    const cx = this.activeRoom.centerX;
    const deskTarget = new THREE.Vector3(cx, 0.98, -BOOTH_D / 2 + 0.95);
    const toDesk = deskTarget.sub(this.camera.position);
    const dist = toDesk.length();
    if (dist > 4.4) return false;
    toDesk.normalize();
    const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation).normalize();
    return lookDir.dot(toDesk) > 0.84;
  }

  private updateAnswerTilesForRoom(room: RoomInstance, dt: number): void {
    const accent = this.chapter?.palette.accent ?? 0xd9a441;
    for (let i = 0; i < room.answerTiles.length; i += 1) {
      const entry = room.answerTiles[i];
      const ch = room.input[i];
      const wasVisible = entry.mesh.visible;
      entry.mesh.visible = ch !== undefined;
      if (ch) {
        const texKey = `${ch}-${room.status}`;
        if (entry.lastKey !== texKey) {
          const mat = entry.mesh.material as THREE.MeshStandardMaterial;
          mat.map = getLetterTileTexture(ch, room.status);
          mat.emissive.setHex(
            room.status === 'ok' ? 0x22c55e : room.status === 'wrong' ? 0xef4444 : accent,
          );
          mat.emissiveIntensity = room.status === 'ok' ? 0.55 : room.status === 'wrong' ? 0.45 : 0.22;
          mat.needsUpdate = true;
          entry.lastKey = texKey;
          if (!wasVisible) entry.pop = 1;
        }
        if (entry.pop > 0) {
          entry.pop = Math.max(0, entry.pop - dt * 8);
          entry.mesh.position.y = entry.baseY + Math.sin(entry.pop * Math.PI) * 0.055;
        }
      } else {
        entry.lastKey = '';
      }
    }
  }

  private postfx: PostFX | null = null;
  private lobbyAtmosphere: LobbyAtmosphere | null = null;
  private chapterArchs: ChapterArch[] = [];
  private disposeEnvironment: (() => void) | null = null;
  private bloomEnabled = true;

  private renderFrame(): void {
    if (this.postfx && this.bloomEnabled) this.postfx.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private frameAccum = 0;
  private frameCount = 0;
  private slowWindows = 0;

  private trackFrameTime(rawDt: number): void {
    if (document.hidden || rawDt > 0.5) {
      this.frameAccum = 0;
      this.frameCount = 0;
      return;
    }
    this.frameAccum += rawDt;
    this.frameCount += 1;
    if (this.frameAccum < 2) return;
    const avg = this.frameAccum / this.frameCount;
    this.frameAccum = 0;
    this.frameCount = 0;
    this.slowWindows = avg > 0.034 ? this.slowWindows + 1 : 0;
    if (this.slowWindows >= 2) {
      this.slowWindows = 0;
      this.cb.onLowFps?.();
    }
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    const elapsed = this.clock.elapsedTime;
    this.trackFrameTime(rawDt);

    // 360° 3D 模型鑑賞室鏡頭與機械結構拆解視圖（Exploded View）
    if (this.showcaseMode) {
      this.keyboard3d.update(dt, this.camera.aspect, this.reducedMotion);
      if (this.showcaseAutoRotate && !this.showcaseDragging && !this.reducedMotion) {
        this.showcaseYaw += dt * 0.32;
      }
      const lookY = this.showcaseKind === 'clock' ? 1.05 : this.showcaseKind === 'door' ? 1.02 : 0.48;
      const r = this.showcaseDist;
      this.camera.position.set(
        Math.sin(this.showcaseYaw) * Math.cos(this.showcasePitch) * r,
        lookY + Math.sin(this.showcasePitch) * r,
        Math.cos(this.showcaseYaw) * Math.cos(this.showcasePitch) * r,
      );
      this.camera.lookAt(0, lookY, 0);

      const activeGroup =
        this.showcaseMachineRig?.group ?? this.showcaseClockRig?.group ?? this.showcaseDoorRig?.group ?? null;
      if (activeGroup) {
        this.showcaseLastOffsets.forEach((off, obj) => {
          obj.position.sub(off);
        });
        this.showcaseLastOffsets.clear();
      }

      this.showcaseMachineRig?.update(dt, elapsed);
      this.showcaseClockRig?.update(dt, elapsed);
      this.showcaseDoorRig?.update(dt, this.showcaseDoorOpen);

      const targetMix = this.showcaseExploded ? 1 : 0;
      if (this.reducedMotion) {
        this.showcaseExplodeMix = targetMix;
      } else {
        this.showcaseExplodeMix += (targetMix - this.showcaseExplodeMix) * Math.min(1, dt * 7.5);
      }

      if (activeGroup && this.showcaseExplodeMix > 0.001) {
        const centerY = this.showcaseKind === 'clock' || this.showcaseKind === 'door' ? 1.15 : 0.45;
        const center = new THREE.Vector3(0, centerY, 0);
        const total = Math.max(1, activeGroup.children.length);
        activeGroup.children.forEach((child, idx) => {
          const base = this.showcaseBasePositions.get(child) ?? child.position;
          const dir = base.clone().sub(center);
          if (dir.lengthSq() < 0.002) {
            const ang = (idx / total) * Math.PI * 2;
            dir.set(Math.cos(ang) * 0.25, 0.28 + (idx % 4) * 0.14, Math.sin(ang) * 0.25);
          }
          const offset = dir.multiplyScalar(0.55 * this.showcaseExplodeMix);
          offset.y += ((idx % 5) - 2) * 0.045 * this.showcaseExplodeMix;
          child.position.add(offset);
          this.showcaseLastOffsets.set(child, offset);
        });
      }

      this.animateDust(dt);
      this.renderFrame();
      return;
    }

    // 中央序廳：第一人稱步行，走入開啟的大門進入展區
    if (!this.chapter) {
      this.updateHub(dt, elapsed);
      return;
    }

    const active = this.activeRoom;
    const cx = active?.centerX ?? 0;

    if (!this.overlayOpen) {
      this.levelElapsed += dt;
      this.idleTimer += dt;
      if (active) active.elapsed = this.levelElapsed;
    }

    if (this.status !== 'ok' && Math.floor(this.levelElapsed) !== this.lastTimerPush) {
      this.lastTimerPush = Math.floor(this.levelElapsed);
      this.pushUI();
    }

    // 偵測輸入模式中的移動行為 -> 自動退出並收回 3D 機械鍵盤
    const axisMag = Math.hypot(this.moveAxis.x, this.moveAxis.z);
    const hasMoveKey =
      this.keys.has('KeyW') ||
      this.keys.has('KeyS') ||
      this.keys.has('KeyA') ||
      this.keys.has('KeyD') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('ArrowDown') ||
      this.keys.has('ArrowLeft') ||
      this.keys.has('ArrowRight');

    if (this.focused === 'machine' && (axisMag > 0.15 || hasMoveKey)) {
      this.unfocus();
    }

    // 檢視縮放 / 密碼機平滑對準 / 平滑返回 / 連通廊道第一人稱步行
    if (this.inspecting === 'wall') {
      const targetPos = new THREE.Vector3(cx, 2.12, -0.45);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 8));
      this.yaw += shortestAngleDelta(this.yaw, 0) * Math.min(1, dt * 8);
      this.pitch += (0 - this.pitch) * Math.min(1, dt * 8);
    } else if (this.inspecting === 'tool') {
      const targetPos = new THREE.Vector3(cx - 0.78, 1.68, -1.45);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 8));
      this.yaw += shortestAngleDelta(this.yaw, Math.PI / 2) * Math.min(1, dt * 8);
      this.pitch += (0 - this.pitch) * Math.min(1, dt * 8);
    } else if (this.inspecting === 'sign') {
      const targetPos = new THREE.Vector3(cx, 1.24, BOOTH_D / 2 - 1.06);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 8));
      this.yaw += shortestAngleDelta(this.yaw, Math.PI) * Math.min(1, dt * 8);
      this.pitch += (-0.44 - this.pitch) * Math.min(1, dt * 8);
    } else if (this.inspecting === 'vista') {
      const targetPos = new THREE.Vector3(cx, 1.72, BOOTH_D / 2 - 0.28);
      this.camera.position.lerp(targetPos, Math.min(1, dt * 8));
      const panKey =
        this.keys.has('KeyQ') ||
        this.keys.has('KeyE') ||
        this.keys.has('ArrowLeft') ||
        this.keys.has('ArrowRight') ||
        this.keys.has('ArrowUp') ||
        this.keys.has('ArrowDown');
      if (panKey) this.vistaAligning = false;
      if (this.vistaAligning) {
        const a = Math.min(1, dt * 8);
        this.yaw += shortestAngleDelta(this.yaw, Math.PI) * a;
        this.pitch += (0.05 - this.pitch) * a;
        if (Math.abs(shortestAngleDelta(this.yaw, Math.PI)) < 0.015 && Math.abs(0.05 - this.pitch) < 0.015) {
          this.vistaAligning = false;
        }
      } else if (!this.overlayOpen) {
        if (this.keys.has('KeyQ') || this.keys.has('ArrowLeft')) this.yaw += 1.65 * dt;
        if (this.keys.has('KeyE') || this.keys.has('ArrowRight')) this.yaw -= 1.65 * dt;
        if (this.keys.has('ArrowUp')) this.pitch += 1.15 * dt;
        if (this.keys.has('ArrowDown')) this.pitch -= 1.15 * dt;
      }
      this.pitch = Math.max(-0.55, Math.min(0.88, this.pitch));
    } else if (this.inspectReturning) {
      const alpha = Math.min(1, dt * 10);
      this.camera.position.lerp(this.savedCamPos, alpha);
      this.yaw += shortestAngleDelta(this.yaw, this.savedYaw) * alpha;
      this.pitch += (this.savedPitch - this.pitch) * alpha;
      if (this.camera.position.distanceTo(this.savedCamPos) < 0.025) {
        this.camera.position.copy(this.savedCamPos);
        this.yaw = this.savedYaw;
        this.pitch = this.savedPitch;
        this.inspectReturning = false;
      }
    } else if (this.focused === 'machine' && this.focusAligning) {
      const alpha = this.reducedMotion ? 1 : Math.min(1, dt * 7.5);
      const focusPos = new THREE.Vector3(cx, 1.48, -0.35);
      this.camera.position.lerp(focusPos, alpha);
      this.yaw += shortestAngleDelta(this.yaw, 0) * alpha;
      this.pitch += (-0.22 - this.pitch) * alpha;
      if (this.camera.position.distanceTo(focusPos) < 0.02 && Math.abs(shortestAngleDelta(this.yaw, 0)) < 0.015) {
        this.camera.position.copy(focusPos);
        this.yaw = 0;
        this.pitch = -0.22;
        this.focusAligning = false;
      }
    } else if (!this.overlayOpen && this.focused !== 'machine') {
      const speed = 2.85 * dt;
      if (this.keys.has('KeyQ')) {
        this.yaw += 1.65 * dt;
      }
      if (this.keys.has('KeyE') && !this.canFocusInput) {
        this.yaw -= 1.65 * dt;
      }
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const move = new THREE.Vector3();

      let keyMoved = false;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) {
        move.add(forward);
        keyMoved = true;
      }
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) {
        move.sub(forward);
        keyMoved = true;
      }
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
        move.add(right);
        keyMoved = true;
      }
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
        move.sub(right);
        keyMoved = true;
      }

      if (axisMag > 0.05) {
        move.addScaledVector(right, this.moveAxis.x);
        move.addScaledVector(forward, this.moveAxis.z);
      }

      if (move.lengthSq() > 0.0001) {
        const mag = keyMoved ? 1 : Math.min(1, axisMag);
        move.normalize().multiplyScalar(speed * mag);

        const curX = this.camera.position.x;
        const curZ = this.camera.position.z;
        let nextX = curX + move.x;
        let nextZ = curZ + move.z;

        // 通過開啟的連通門洞時柔和導引至門洞中心，避免卡門框
        if (Math.abs(move.x) > 0.0001 && Math.abs(curZ - DOOR_Z) < 0.72) {
          const roomBoundary = Math.round((nextX - BOOTH_W / 2) / ROOM_SPACING) * ROOM_SPACING + BOOTH_W / 2;
          if (Math.abs(nextX - roomBoundary) < 0.85 && !this.isWalkablePosition(nextX, curZ)) {
            const guidedZ = curZ + (DOOR_Z - curZ) * Math.min(1, dt * 10);
            if (this.isWalkablePosition(nextX, guidedZ)) {
              nextZ = guidedZ;
            }
          }
        }

        // X 與 Z 分軸碰撞滑行
        const resolvedX = this.isWalkablePosition(nextX, curZ) ? nextX : curX;
        const resolvedZ = this.isWalkablePosition(resolvedX, nextZ) ? nextZ : curZ;
        this.camera.position.x = resolvedX;
        this.camera.position.z = resolvedZ;

        this.idleTimer = 0;
        this.bobPhase += dt * 9.5;
        const stepIdx = Math.floor(this.bobPhase / Math.PI);
        if (stepIdx !== this.lastStepCount) {
          this.lastStepCount = stepIdx;
          sfx.footstep();
        }
        if (!this.reducedMotion) {
          this.camera.position.y = this.baseEyeY + Math.sin(this.bobPhase) * 0.024;
        }
      } else {
        this.camera.position.y += (this.baseEyeY - this.camera.position.y) * Math.min(1, dt * 8);
      }
    }

    // 依玩家當前 X 座標自動切換所在展間（支援往返任意已解鎖展間）
    if (this.rooms.length > 0 && this.inspecting === 'none') {
      const nearestRoom = Math.max(
        0,
        Math.min(this.rooms.length - 1, Math.round(this.camera.position.x / ROOM_SPACING)),
      );
      if (nearestRoom !== this.levelIndex) {
        this.switchActiveRoom(nearestRoom);
      }

      // 若玩家步入最後一間已開啟之章節出口門檻，觸發章節完成
      const lastRoom = this.rooms[this.rooms.length - 1];
      if (
        !this.chapterCompleteTriggered &&
        lastRoom.doorOpen &&
        lastRoom.openProgress >= 0.7 &&
        this.camera.position.x >= lastRoom.centerX + 2.42 &&
        Math.abs(this.camera.position.z - DOOR_Z) < 0.65
      ) {
        this.advance();
      }
    }

    // 答錯輕微阻尼鏡頭震動（始終維持 Z 翻滾為 0）
    let shakeYaw = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      shakeYaw = Math.sin(this.shakeTimer * 48) * 0.018 * (this.shakeTimer / 0.28);
    }
    this.camera.rotation.set(this.pitch, this.yaw + shakeYaw, 0, 'YXZ');

    // 更新 3D 彈出式機械鍵盤動畫
    this.keyboard3d.update(dt, this.camera.aspect, this.reducedMotion);

    // 隨身手電筒與展間跟隨主燈
    if (this.flashlightOn) {
      this.flashlight.position.copy(this.camera.position);
      const lookDir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
      this.flashlightTarget.position.copy(this.camera.position).addScaledVector(lookDir, 4);
    }

    const followAlpha = Math.min(1, dt * 5);
    const activeX = this.activeRoom?.centerX ?? 0;
    if (this.activeChandelierLight) {
      this.activeChandelierLight.position.x += (activeX - this.activeChandelierLight.position.x) * followAlpha;
    }
    if (this.activeDeskLight) {
      this.activeDeskLight.position.x += (activeX - this.activeDeskLight.position.x) * followAlpha;
    }
    if (this.hallFollowLight) {
      this.hallFollowLight.position.x += (activeX - this.hallFollowLight.position.x) * followAlpha;
    }

    // 準星互動目標與密碼輸入台瞄準偵測
    if (!this.overlayOpen && this.inspecting === 'none') {
      const hit = this.getCenterHit();
      const nextHover: InteractKind = hit
        ? ((hit.userData.action ?? hit.userData.kind ?? 'none') as InteractKind)
        : 'none';
      const nextCanFocus = this.computeCanFocusInput();
      const nextPropLabel = nextHover === 'prop' ? String(hit?.userData.propLabel ?? '') : '';
      if (nextHover !== this.hovered || nextCanFocus !== this.canFocusInput || nextPropLabel !== this.hoveredPropLabel) {
        this.hovered = nextHover;
        this.hoveredPropLabel = nextPropLabel;
        this.canFocusInput = nextCanFocus;
        this.pushUI();
      }
    }

    // 更新全部展間之密碼機、大門緩慢開啟（~1.4s）、紅綠指示燈、擺鐘、實體按鈕與字磚
    for (const room of this.rooms) {
      if (Math.abs(room.index - this.levelIndex) <= 1) {
        room.machineRig.update(dt, elapsed);
      }
      room.clockRig?.update(dt, elapsed);

      const targetOpen = room.doorOpen ? 1 : 0;
      if (room.openProgress !== targetOpen) {
        const step = this.reducedMotion ? 1 : dt / DOOR_OPEN_DURATION;
        if (room.openProgress < targetOpen) {
          room.openProgress = Math.min(targetOpen, room.openProgress + step);
        } else {
          room.openProgress = Math.max(targetOpen, room.openProgress - step);
        }
      }
      room.doorRig.update(room.openProgress, room.doorOpen, elapsed);

      room.buttonMeshes.forEach((b) => {
        if (b.press > 0) {
          b.press = Math.max(0, b.press - dt * 7);
          b.mesh.position.y = b.baseY - Math.sin(b.press * Math.PI) * 0.032;
        }
      });

      this.updateAnswerTilesForRoom(room, dt);
    }

    this.towerRig?.update(dt, elapsed, this.hintActive);
    this.sceneryRig?.update(dt, elapsed);
    for (const arch of this.chapterArchs) arch.update(elapsed, this.reducedMotion);
    this.animateDust(dt);

    if (!this.hintActive && this.status === 'idle' && this.idleTimer > 60) {
      this.hintActive = true;
      if (!this.hintSent) {
        this.hintSent = true;
        sfx.hint();
      }
      this.syncRoomStateFromActive();
      this.pushUI();
    }

    this.renderFrame();
  };

  private animateDust(dt: number): void {
    if (!this.dustPoints || this.reducedMotion) return;
    const pos = this.dustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      let y = pos.getY(i) + dt * 0.045;
      if (y > WALL_H) y = 0.25;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    sfx.stopAmbient();
    this.exitPointerLockSafe();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('click', this.onClick);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.onPointerUp);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.keyboard3d?.dispose();
    this.clearRoom();
    disposeAllCachedTextures();
    this.postfx?.dispose();
    this.disposeEnvironment?.();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
