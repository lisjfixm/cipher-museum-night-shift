import * as THREE from 'three';
import type { ChapterDef, PuzzleLevel } from '../types';
import { normalize } from '../crypto/cipher';
import { drawToolWall } from '../data/toolData';
import { sfx } from '../audio/sfx';

export type MachineStatus = 'idle' | 'wrong' | 'ok';

export interface LevelUIState {
  screen: 'lobby' | 'level';
  chapterName: string;
  chapterSubtitle: string;
  levelId: string;
  levelTitle: string;
  answerLabel: string;
  input: string;
  status: MachineStatus;
  prompt: string;
  toolWallTitle?: string;
  levelIndex: number;
  levelCount: number;
  hint: boolean;
  focused: 'none' | 'machine' | 'door' | 'tool' | 'submit' | 'back';
  doorOpen: boolean;
}

interface GameCallbacks {
  onUI: (state: LevelUIState) => void;
  onSolved: (levelId: string, chapter: number, levelIndex: number, answer: string) => void;
}

const BOOTH_W = 6;
const BOOTH_D = 6;
const WALL_H = 3.2;
// 玻璃後方的大展廳：地板下沉，天花板與隔間同高。
const HALL_FLOOR = -0.6;
const HALL_W = 16;
const HALL_BACK = 15;
const HALL_DEPTH = HALL_BACK - BOOTH_D / 2;
const HALL_CENTER_Z = (BOOTH_D / 2 + HALL_BACK) / 2;

function stdMaterial(color: number | THREE.Color, roughness = 0.9, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function dim(color: number, factor: number): THREE.Color {
  return new THREE.Color(color).multiplyScalar(factor);
}

/** 單字磚字母貼圖（快取重複使用）。 */
function letterTexture(ch: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#10130f';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e8dcc2';
  ctx.font = 'bold 72px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ch, 64, 70);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTextTexture(lines: { text: string; italic: number[] }[], accent: string, width = 1024, height = 512): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#14100b';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#e8dcc2';
  ctx.font = '34px "Noto Sans TC", monospace';
  ctx.textBaseline = 'middle';
  const lineHeight = Math.min(56, height / (lines.length + 1));
  lines.forEach((line, i) => {
    const y = lineHeight * (i + 1);
    let x = 60;
    const chars = line.text.split('');
    chars.forEach((ch, idx) => {
      const isMarked = line.italic.includes(idx);
      ctx.fillStyle = isMarked ? accent : '#e8dcc2';
      ctx.font = isMarked ? 'italic 700 34px "Noto Sans TC", monospace' : '34px "Noto Sans TC", monospace';
      ctx.fillText(ch, x, y);
      x += ctx.measureText(ch).width + 2;
    });
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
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
  private disposables: { dispose(): void }[] = [];

  private chapter: ChapterDef | null = null;
  private levelIndex = 0;
  private level: PuzzleLevel | null = null;
  private input = '';
  private status: MachineStatus = 'idle';
  private focused: 'none' | 'machine' | 'door' | 'tool' | 'submit' | 'back' = 'none';
  private wrongCount = 0;
  private idleTimer = 0;
  private hintActive = false;
  private hintSent = false;
  private doorOpen = false;

  private yaw = 0;
  private pitch = -0.1;
  private keys = new Set<string>();
  private raycaster = new THREE.Raycaster();
  private interactables: THREE.Object3D[] = [];
  private roomGroup: THREE.Group | null = null;
  private tower: THREE.Group | null = null;
  private doorMesh: THREE.Mesh | null = null;
  private machineMesh: THREE.Mesh | null = null;

  // 3D 操作台：答案字磚槽與實體按鈕
  private tileSlots: THREE.Mesh[] = [];
  private answerTiles: THREE.Mesh[] = [];

  // 觸控狀態
  private moveAxis = { x: 0, z: 0 };
  private joyPointerId: number | null = null;
  private joyOrigin = { x: 0, y: 0 };
  private lookPointerId: number | null = null;
  private lastLook = { x: 0, y: 0 };
  private tapStart = { x: 0, y: 0, t: 0 };
  private lastTouchTapAt = -1000;

  constructor(container: HTMLElement, cb: GameCallbacks) {
    this.container = container;
    this.cb = cb;
    (window as unknown as Record<string, unknown>).__cipherGame = this;
    this.initRenderer();
    this.bindEvents();
  }

  debugState(): { focused: string; input: string; interactables: number; status: MachineStatus } {
    return { focused: this.focused, input: this.input, interactables: this.interactables.length, status: this.status };
  }

  private initRenderer(): void {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, this.container.clientWidth / this.container.clientHeight, 0.1, 100);
    this.camera.position.set(0, 1.6, 1.5);

    const ambient = new THREE.AmbientLight(0x8899aa, 0.95);
    const main = new THREE.PointLight(0xffe6b0, 1.8, 18);
    main.position.set(0, 2.6, -1);
    this.scene.add(ambient, main);

    window.addEventListener('resize', this.onResize);
    this.loop();
  }

  private onResize = (): void => {
    if (!this.renderer) return;
    this.camera.aspect = this.container.clientWidth / this.container.clientHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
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
    this.renderer.domElement.style.touchAction = 'none';
  }

  // ---- 觸控介面（供 React 虛擬搖桿／拖曳視角呼叫）----

  /** 設定移動軸：x 右側為正、z 前方為正，範圍 -1～1。 */
  setMoveAxis(x: number, z: number): void {
    this.moveAxis.x = Math.max(-1, Math.min(1, x));
    this.moveAxis.z = Math.max(-1, Math.min(1, z));
  }

  /** 觸控點擊聚焦／互動。 */
  focusTap(): void {
    this.raycastInteractable();
  }

  /** 由虛擬鍵盤寫入答案（過濾為字母數字、轉大寫）。 */
  setAnswerText(raw: string): void {
    const next = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24);
    this.input = next;
    this.idleTimer = 0;
    this.hintActive = false;
    sfx.key();
    this.pushUI();
  }

  submitAnswer(): void {
    this.submit();
  }

  backspace(): void {
    this.input = this.input.slice(0, -1);
    this.pushUI();
  }

  private onPointerDown = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    if (e.pointerType !== 'touch') return;
    if (relX < rect.width * 0.45 && this.joyPointerId === null) {
      this.joyPointerId = e.pointerId;
      this.joyOrigin = { x: e.clientX, y: e.clientY };
      this.moveAxis = { x: 0, z: 0 };
    } else if (this.lookPointerId === null) {
      this.lookPointerId = e.pointerId;
      this.lastLook = { x: e.clientX, y: e.clientY };
    }
    if (e.pointerId === this.lookPointerId) {
      this.tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    if (e.pointerId === this.joyPointerId) {
      const dx = e.clientX - this.joyOrigin.x;
      const dy = e.clientY - this.joyOrigin.y;
      const radius = 52;
      const len = Math.hypot(dx, dy);
      const scale = len > radius ? radius / len : 1;
      this.moveAxis.x = (dx * scale) / radius;
      this.moveAxis.z = (-dy * scale) / radius;
    } else if (e.pointerId === this.lookPointerId) {
      const dx = e.clientX - this.lastLook.x;
      const dy = e.clientY - this.lastLook.y;
      this.lastLook = { x: e.clientX, y: e.clientY };
      this.yaw -= dx * 0.0042;
      this.pitch -= dy * 0.0042;
      this.pitch = Math.max(-0.9, Math.min(0.9, this.pitch));
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    const moved = Math.hypot(e.clientX - this.tapStart.x, e.clientY - this.tapStart.y);
    const quick = performance.now() - this.tapStart.t < 350;
    if (e.pointerId === this.joyPointerId) {
      this.joyPointerId = null;
      this.moveAxis = { x: 0, z: 0 };
    }
    if (e.pointerId === this.lookPointerId) {
      this.lookPointerId = null;
    }
    if (moved < 12 && quick) {
      this.lastTouchTapAt = performance.now();
      this.raycastInteractable();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    // 焦點在 DOM 輸入框時，改由輸入框 onChange 處理，避免重複入字。
    if (document.activeElement instanceof HTMLInputElement) return;
    this.keys.add(e.code);
    if (this.focused === 'door' && this.doorOpen && e.key === 'Enter') {
      this.advance();
      return;
    }
    if (this.focused === 'machine') {
      if (e.key === 'Enter') {
        this.submit();
        return;
      }
      if (e.key === 'Backspace') {
        this.input = this.input.slice(0, -1);
        this.pushUI();
        return;
      }
      if (/^[a-zA-Z0-9]$/.test(e.key) && this.input.length < 24) {
        this.input += e.key.toUpperCase();
        this.idleTimer = 0;
        this.hintActive = false;
        sfx.key();
        this.pushUI();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (document.pointerLockElement) {
      this.yaw -= e.movementX * 0.0022;
      this.pitch -= e.movementY * 0.0022;
      this.pitch = Math.max(-0.9, Math.min(0.9, this.pitch));
    }
  };

  private onClick = (e: Event): void => {
    // 點擊來自 HUD 按鈕等 DOM 元素時不做射線聚焦，避免蓋掉大廳狀態。
    if (e.target !== this.renderer.domElement) return;
    // 觸控的點選已由 pointerup 處理，避免合成 click 重複觸發。
    if (e instanceof MouseEvent && performance.now() - this.lastTouchTapAt < 600) return;
    try {
      if (document.pointerLockElement !== this.renderer.domElement) {
        const result = this.renderer.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
        result?.catch?.(() => undefined);
      }
    } catch {
      // 無指標鎖環境（headless 或不支援）直接忽略。
    }
    this.raycastInteractable();
  };

  private raycastInteractable(): void {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.interactables, false);
    const prev = this.focused;
    this.focused = 'none';
    if (hits.length > 0) {
      const obj = hits[0].object;
      const action = obj.userData.action as 'submit' | 'back' | undefined;
      if (action === 'submit') {
        this.submit();
        return;
      }
      if (action === 'back') {
        this.backspace();
        return;
      }
      this.focused = (obj.userData.kind as typeof this.focused) ?? 'none';
    }
    if (this.focused !== prev) sfx.click();
    this.pushUI();
  }

  returnToLobby(): void {
    this.chapter = null;
    this.level = null;
    this.focused = 'none';
    this.input = '';
    this.status = 'idle';
    this.doorOpen = false;
    this.keys.clear();
    this.moveAxis = { x: 0, z: 0 };
    this.joyPointerId = null;
    this.lookPointerId = null;
    this.clearRoom();
  }

  startChapter(chapter: ChapterDef): void {
    this.chapter = chapter;
    this.levelIndex = 0;
    this.clearRoom();
    this.buildChapterShell();
    this.loadLevel(0);
  }

  private buildChapterShell(): void {
    if (!this.chapter) return;
    const p = this.chapter.palette;
    const group = this.roomGroup!;
    this.scene.fog = new THREE.Fog(p.fog, 9, 30);

    // 隔間（小房間）地板與天花板
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_W, BOOTH_D), stdMaterial(p.floor, 0.9));
    floor.rotation.x = -Math.PI / 2;
    group.add(floor);

    const boothCeil = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_W, BOOTH_D), stdMaterial(dim(p.wall, 0.8), 0.95));
    boothCeil.rotation.x = Math.PI / 2;
    boothCeil.position.set(0, WALL_H, 0);
    group.add(boothCeil);

    // 玻璃後方的大展廳：地板下沉、天花板與小房間同高
    const hallFloorMat = new THREE.MeshStandardMaterial({ color: dim(p.floor, 0.78), roughness: 0.95, emissive: dim(p.floor, 0.5), emissiveIntensity: 0.12 });
    const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_DEPTH), hallFloorMat);
    hallFloor.rotation.x = -Math.PI / 2;
    hallFloor.position.set(0, HALL_FLOOR, HALL_CENTER_Z);
    group.add(hallFloor);

    const hallCeil = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, HALL_DEPTH), stdMaterial(dim(p.wall, 0.75), 0.95));
    hallCeil.rotation.x = Math.PI / 2;
    hallCeil.position.set(0, WALL_H, HALL_CENTER_Z);
    group.add(hallCeil);

    const hallWallMat = new THREE.MeshStandardMaterial({ color: dim(p.wall, 0.82), roughness: 0.95, emissive: dim(p.wall, 0.5), emissiveIntensity: 0.12 });
    const hallWallH = WALL_H - HALL_FLOOR;
    const hallLeft = new THREE.Mesh(new THREE.PlaneGeometry(HALL_DEPTH, hallWallH), hallWallMat);
    hallLeft.rotation.y = Math.PI / 2;
    hallLeft.position.set(-HALL_W / 2, (WALL_H + HALL_FLOOR) / 2, HALL_CENTER_Z);
    const hallRight = hallLeft.clone();
    hallRight.rotation.y = -Math.PI / 2;
    hallRight.position.x = HALL_W / 2;
    const hallBack = new THREE.Mesh(new THREE.PlaneGeometry(HALL_W, hallWallH), hallWallMat);
    hallBack.position.set(0, (WALL_H + HALL_FLOOR) / 2, HALL_BACK);
    group.add(hallLeft, hallRight, hallBack);

    // 高低地板交界的門檻階沿
    const curb = new THREE.Mesh(new THREE.BoxGeometry(BOOTH_W, -HALL_FLOOR, 0.18), stdMaterial(p.wall, 0.9));
    curb.position.set(0, HALL_FLOOR / 2, BOOTH_D / 2);
    group.add(curb);

    // 大廳左右立柱，拉開縱深
    const colMat = stdMaterial(dim(p.wall, 0.9), 0.85);
    for (const sx of [-1, 1]) {
      for (const z of [6.5, 11.5]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.5, hallWallH, 0.5), colMat);
        col.position.set(sx * (HALL_W / 2 - 0.6), (WALL_H + HALL_FLOOR) / 2, z);
        group.add(col);
      }
    }

    // 大廳主暖光＋靠近玻璃的補光（比隔間暗）
    const hallLight = new THREE.PointLight(p.light, 2.2, 18, 1.6);
    hallLight.position.set(0, 2.6, HALL_CENTER_Z);
    const hallFill = new THREE.PointLight(p.light, 1.2, 12, 1.6);
    hallFill.position.set(0, 1.8, 5.5);
    group.add(hallLight, hallFill);
  }

  private clearRoom(): void {
    if (this.roomGroup) {
      this.scene.remove(this.roomGroup);
      this.roomGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mat = obj.material as THREE.Material | THREE.Material[];
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat.dispose();
        }
      });
    }
    this.interactables = [];
    this.tileSlots = [];
    this.answerTiles = [];
    this.roomGroup = new THREE.Group();
    this.scene.add(this.roomGroup);
  }

  private loadLevel(index: number): void {
    if (!this.chapter) return;
    this.levelIndex = index;
    this.level = this.chapter.levels[index];
    this.input = '';
    this.status = 'idle';
    this.wrongCount = 0;
    this.doorOpen = false;
    this.idleTimer = 0;
    this.hintActive = false;
    this.hintSent = false;
    this.clearRoom();
    this.buildChapterShell();
    this.buildBooth();
    this.pushUI();
  }

  private buildBooth(): void {
    if (!this.chapter || !this.level) return;
    const p = this.chapter.palette;
    const group = this.roomGroup!;

    // 題目牆（正前方）：立體鑲框展示板
    const wallTex = makeTextTexture(this.level.wall, `#${p.accent.toString(16).padStart(6, '0')}`);
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.3),
      new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 }),
    );
    board.position.set(0, 1.7, -BOOTH_D / 2 + 0.05);
    group.add(board);

    const boardBack = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 2.5, 0.1),
      stdMaterial(dim(p.wall, 0.7), 0.9),
    );
    boardBack.position.set(0, 1.7, -BOOTH_D / 2 - 0.05);
    group.add(boardBack);
    const boardFrameMat = stdMaterial(p.accent, 0.5, 0.4);
    const bFrameTop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.1, 0.12), boardFrameMat);
    bFrameTop.position.set(0, 2.92, -BOOTH_D / 2 + 0.08);
    const bFrameBottom = bFrameTop.clone();
    bFrameBottom.position.y = 0.48;
    const bFrameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.12), boardFrameMat);
    bFrameLeft.position.set(-2.25, 1.7, -BOOTH_D / 2 + 0.08);
    const bFrameRight = bFrameLeft.clone();
    bFrameRight.position.x = 2.25;
    group.add(bFrameTop, bFrameBottom, bFrameLeft, bFrameRight);

    // 密碼機（依機器類型切換造型）
    const machineMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.5, metalness: 0.4 });
    const machine = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.5), machineMat);
    machine.position.set(0, 0.7, -BOOTH_D / 2 + 0.55);
    machine.userData.kind = 'machine';
    group.add(machine);
    this.machineMesh = machine;

    if (this.level.machine === 'dial') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.06, 10, 24),
        new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.4, metalness: 0.6 }),
      );
      ring.position.set(0, 0.75, -BOOTH_D / 2 + 0.82);
      group.add(ring);
    } else if (this.level.machine === 'bricks') {
      for (let i = 0; i < 8; i += 1) {
        const brick = new THREE.Mesh(
          new THREE.BoxGeometry(0.2, 0.22, 0.18),
          new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.7 }),
        );
        brick.position.set(-0.77 + i * 0.22, 0.78, -BOOTH_D / 2 + 0.82);
        group.add(brick);
      }
    } else {
      const roller = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 1.8, 12),
        new THREE.MeshStandardMaterial({ color: 0x555a62, roughness: 0.5, metalness: 0.5 }),
      );
      roller.rotation.z = Math.PI / 2;
      roller.position.set(0, 1.15, -BOOTH_D / 2 + 0.55);
      group.add(roller);
    }

    // 放大的隱形命中盒，方便準星對準機器
    const proxy = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.8, 1.2),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    proxy.position.copy(machine.position);
    proxy.userData.kind = 'machine';
    group.add(proxy);
    this.interactables.push(proxy);

    // 3D 操作台：答案字磚槽＋實體按鈕（取代平面顯示板）
    const answerLen = this.level.answer.length;
    const rackMat = stdMaterial(0x2a2d33, 0.5, 0.4);
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(Math.max(answerLen * 0.28, 1.6), 0.12, 0.5), rackMat);
    rackBase.position.set(0, 0.95, -1.7);
    group.add(rackBase);

    const slotMat = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8 });
    const slotW = 0.24;
    const spacing = 0.28;
    const startX = -((answerLen - 1) * spacing) / 2;
    for (let i = 0; i < answerLen; i += 1) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.26, 0.06), slotMat);
      slot.position.set(startX + i * spacing, 1.08, -1.7);
      group.add(slot);
      this.tileSlots.push(slot);

      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.22, 0.05),
        new THREE.MeshStandardMaterial({ color: p.accent, emissive: p.accent, emissiveIntensity: 0.25, roughness: 0.5 }),
      );
      tile.position.set(startX + i * spacing, 1.08, -1.66);
      tile.visible = false;
      group.add(tile);
      this.answerTiles.push(tile);
    }

    // 實體按鈕：退格（左）、提交（右）
    const mkButton = (label: string, action: 'back' | 'submit', x: number, color: number) => {
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 }),
      );
      btn.position.set(x, 1.0, -1.7);
      btn.userData.action = action;
      const proxy = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
      proxy.position.copy(btn.position);
      proxy.userData.action = action;
      group.add(btn, proxy);
      this.interactables.push(proxy);
      void label;
    };
    mkButton('退格', 'back', -(Math.max(answerLen * 0.28, 1.6) / 2 + 0.35), 0x4a3b22);
    mkButton('提交', 'submit', Math.max(answerLen * 0.28, 1.6) / 2 + 0.35, 0x2a3b2a);

    // 後牆玻璃（隔間與大展廳之間，落地至下沉地板）
    const glassH = WALL_H - HALL_FLOOR;
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(BOOTH_W, glassH),
      new THREE.MeshStandardMaterial({
        color: 0xbfe0ea,
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
    );
    glass.position.set(0, (WALL_H + HALL_FLOOR) / 2, BOOTH_D / 2);
    group.add(glass);

    // 玻璃金屬邊框
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3a4656, roughness: 0.6, metalness: 0.5 });
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(BOOTH_W, 0.08, 0.08), frameMat);
    frameTop.position.set(0, WALL_H - 0.04, BOOTH_D / 2);
    const frameBottom = frameTop.clone();
    frameBottom.position.y = HALL_FLOOR + 0.04;
    const frameLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, glassH, 0.08), frameMat);
    frameLeft.position.set(-BOOTH_W / 2, (WALL_H + HALL_FLOOR) / 2, BOOTH_D / 2);
    const frameRight = frameLeft.clone();
    frameRight.position.x = BOOTH_W / 2;
    group.add(frameTop, frameBottom, frameLeft, frameRight);

    // 隔間中央上方黃色吊燈（吊線接天花板，燈泡加大發光）
    const lamp = new THREE.Group();
    const cordMat = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.6 });
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12), cordMat);
    canopy.position.y = WALL_H - 0.025;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 8), cordMat);
    cord.position.y = WALL_H - 0.325;
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide });
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.32, 20, 1, true), shadeMat);
    shade.position.y = 2.55;
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffe28a,
      emissive: 0xffd24a,
      emissiveIntensity: 1.7,
      roughness: 0.4,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), bulbMat);
    bulb.position.y = 2.42;
    const lampLight = new THREE.PointLight(0xffd24a, 1.6, 10, 1.6);
    lampLight.position.set(0, 2.42, 0);
    lamp.add(canopy, cord, shade, bulb, lampLight);
    lamp.position.set(0, 0, 0);
    group.add(lamp);

    // 側牆
    const sideMat = new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.95 });
    const left = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_D, WALL_H), sideMat);
    left.rotation.y = Math.PI / 2;
    left.position.set(-BOOTH_W / 2, WALL_H / 2, 0);
    const right = left.clone();
    right.rotation.y = -Math.PI / 2;
    right.position.x = BOOTH_W / 2;
    group.add(left, right);

    // 前牆實體封閉＋四角立柱＋踢腳線（完整 3D 隔間）
    const frontWall = new THREE.Mesh(new THREE.PlaneGeometry(BOOTH_W, WALL_H), sideMat);
    frontWall.position.set(0, WALL_H / 2, -BOOTH_D / 2);
    group.add(frontWall);
    const colCornerMat = stdMaterial(dim(p.wall, 0.85), 0.9);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.25, WALL_H, 0.25), colCornerMat);
        col.position.set(sx * (BOOTH_W / 2 - 0.12), WALL_H / 2, sz * (BOOTH_D / 2 - 0.12));
        group.add(col);
      }
    }
    const baseMat = stdMaterial(dim(p.wall, 0.6), 0.9);
    for (const sx of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, BOOTH_D), baseMat);
      base.position.set(sx * (BOOTH_W / 2 - 0.03), 0.06, 0);
      group.add(base);
    }

    // 工具牆（繪製該關專用參考資料）
    if (this.level.toolWall) {
      const toolCanvas = document.createElement('canvas');
      toolCanvas.width = 1024;
      toolCanvas.height = 640;
      drawToolWall(toolCanvas, {
        kind: this.level.toolWall.kind,
        title: this.level.toolWall.title,
        data: this.level.toolWall.data,
        ciphertext: this.level.ciphertext,
      });
      const toolTex = new THREE.CanvasTexture(toolCanvas);
      toolTex.anisotropy = 8;
      toolTex.colorSpace = THREE.SRGBColorSpace;
      const tool = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 1.7),
        new THREE.MeshStandardMaterial({ map: toolTex, roughness: 0.9 }),
      );
      tool.rotation.y = Math.PI / 2;
      tool.position.set(-BOOTH_W / 2 + 0.05, 1.6, 0);
      tool.userData.kind = 'tool';
      const toolBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 1.86, 2.76),
        stdMaterial(dim(p.wall, 0.7), 0.9),
      );
      toolBack.position.set(-BOOTH_W / 2 + 0.02, 1.6, 0);
      group.add(tool, toolBack);
      this.interactables.push(tool);
    }

    // 出口門（右側）
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 2.2, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x4a3b22, roughness: 0.7 }),
    );
    door.position.set(BOOTH_W / 2 - 0.06, 1.1, -1.2);
    door.userData.kind = 'door';
    group.add(door);
    const doorProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 2.4, 1.6),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    doorProxy.position.copy(door.position);
    doorProxy.userData.kind = 'door';
    group.add(doorProxy);
    this.doorMesh = door;
    this.interactables.push(doorProxy);

    // 中央教學塔（玻璃外的大展廳中，立於下沉地板）
    this.tower = new THREE.Group();
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(1.2, 0.3, 1.2),
      stdMaterial(dim(p.wall, 0.8), 0.85),
    );
    pedestal.position.y = HALL_FLOOR + 0.15;
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.65, 2.2, 20),
      new THREE.MeshStandardMaterial({ color: p.wall, emissive: p.accent, emissiveIntensity: 0.25, roughness: 0.6 }),
    );
    core.position.y = HALL_FLOOR + 0.3 + 1.1;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.05, 10, 32),
      new THREE.MeshStandardMaterial({ color: p.accent, emissive: p.accent, emissiveIntensity: 0.6 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = HALL_FLOOR + 1.5;
    this.tower.add(pedestal, core, ring);
    this.tower.position.set(0, 0, HALL_CENTER_Z);
    group.add(this.tower);
  }

  private submit(): void {
    if (!this.level) return;
    if (normalize(this.input) === normalize(this.level.answer)) {
      this.status = 'ok';
      this.doorOpen = true;
      sfx.ok();
      this.cb.onSolved(this.level.id, this.chapter!.index, this.levelIndex, this.level.answer);
    } else {
      this.status = 'wrong';
      this.wrongCount += 1;
      sfx.error();
    }
    this.pushUI();
  }

  advance(): void {
    if (!this.chapter) return;
    if (this.levelIndex + 1 < this.chapter.levels.length) {
      sfx.door();
      this.loadLevel(this.levelIndex + 1);
    }
  }

  private pushUI(): void {
    if (!this.level || !this.chapter) return;
    const prompt =
      this.focused === 'machine'
        ? '打字輸入答案，Enter 提交'
        : this.focused === 'door' && this.doorOpen
          ? 'Enter 進入下一關'
          : this.focused === 'tool'
            ? '檢視工具牆'
            : '看向機器並點擊聚焦';
    this.cb.onUI({
      screen: 'level',
      chapterName: this.chapter.name,
      chapterSubtitle: this.chapter.subtitle,
      levelId: this.level.id,
      levelTitle: this.level.title,
      answerLabel: this.level.answerLabel,
      input: this.input,
      status: this.status,
      prompt,
      toolWallTitle: this.level.toolWall?.title,
      levelIndex: this.levelIndex,
      levelCount: this.chapter.levels.length,
      hint: this.hintActive,
      focused: this.focused,
      doorOpen: this.doorOpen,
    });
  }

  private loop = (): void => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = this.clock.getDelta();
    this.idleTimer += dt;

    // 移動（鍵盤 WASD 或觸控搖桿軸）
    const speed = 2.4 * dt;
    const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    const move = new THREE.Vector3();
    if (this.keys.has('KeyW') || this.moveAxis.z > 0) move.add(forward);
    if (this.keys.has('KeyS') || this.moveAxis.z < 0) move.sub(forward);
    if (this.keys.has('KeyD') || this.moveAxis.x > 0) move.add(right);
    if (this.keys.has('KeyA') || this.moveAxis.x < 0) move.sub(right);
    const axisMag = Math.hypot(this.moveAxis.x, this.moveAxis.z);
    if (axisMag > 0.05) {
      move.normalize().multiplyScalar(speed * Math.min(1, axisMag));
      this.camera.position.add(move);
      this.camera.position.x = Math.max(-2.4, Math.min(2.4, this.camera.position.x));
      this.camera.position.z = Math.max(-2.4, Math.min(2.4, this.camera.position.z));
      this.idleTimer = 0;
    }
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    if (this.tower) {
      this.tower.rotation.y += dt * 0.4;
      if (this.hintActive) {
        const pulse = 0.5 + Math.sin(performance.now() * 0.006) * 0.3;
        this.tower.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            const mat = obj.material as THREE.MeshStandardMaterial;
            if (mat.emissive) mat.emissiveIntensity = pulse;
          }
        });
      }
    }

    // 閒置 90 秒觸發教學板引導
    if (!this.hintActive && this.status === 'idle' && this.idleTimer > 90) {
      this.hintActive = true;
      if (!this.hintSent) {
        this.hintSent = true;
        sfx.hint();
      }
      this.pushUI();
    }

    // 3D 字磚槽即時更新
    for (let i = 0; i < this.answerTiles.length; i += 1) {
      const tile = this.answerTiles[i];
      const ch = this.input[i];
      tile.visible = ch !== undefined;
      if (ch) {
        const mat = tile.material as THREE.MeshStandardMaterial;
        mat.map = letterTexture(ch);
        mat.emissiveIntensity = this.status === 'ok' ? 0.6 : this.status === 'wrong' ? 0.5 : 0.25;
        mat.needsUpdate = true;
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  dispose(): void {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('click', this.onClick);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('pointermove', this.onPointerMove);
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.domElement.removeEventListener('pointercancel', this.onPointerUp);
    this.clearRoom();
    this.renderer.dispose();
    this.container.removeChild(this.renderer.domElement);
  }
}
