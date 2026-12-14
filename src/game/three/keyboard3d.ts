// 精雕 3D 彈出式黃銅黑檀機械鍵盤（v1.3.0）：
// 附著於攝影機底部視野，進入密碼輸入模式時平滑彈出，支援滑鼠點擊／觸控 Raycast 與實體鍵盤聯動下壓回彈。

import * as THREE from 'three';

export type Keyboard3DKeyKind = 'letter' | 'del' | 'clr' | 'enter';

interface KeyCapEntry {
  label: string;
  group: THREE.Group;
  baseY: number;
  offsetY: number;
  velocityY: number;
  flash: number;
  topMat: THREE.MeshStandardMaterial;
  bezelMat: THREE.MeshStandardMaterial;
  baseEmissive: number;
  baseBezelColor: number;
  hovered: boolean;
}

interface KeyLayoutSpec {
  label: string;
  subLabel?: string;
  x: number;
  z: number;
  width: number;
  kind: Keyboard3DKeyKind;
}

const KEY_THEMES: Record<
  Keyboard3DKeyKind,
  { bg: string; border: string; fg: string; subFg: string; capHex: number; bezelHex: number }
> = {
  letter: {
    bg: '#161920',
    border: '#cfa049',
    fg: '#f6ebd4',
    subFg: '#b8a88a',
    capHex: 0x1a1d26,
    bezelHex: 0xcfa049,
  },
  del: {
    bg: '#34230e',
    border: '#e6b252',
    fg: '#fde68a',
    subFg: '#f5b841',
    capHex: 0x3b2711,
    bezelHex: 0xe6a832,
  },
  clr: {
    bg: '#361417',
    border: '#e05252',
    fg: '#fecaca',
    subFg: '#f87171',
    capHex: 0x3c161a,
    bezelHex: 0xd94b4b,
  },
  enter: {
    bg: '#102e1f',
    border: '#36c978',
    fg: '#bbf7d0',
    subFg: '#4ade80',
    capHex: 0x133524,
    bezelHex: 0x36c978,
  },
};

function createKeyLegendTexture(
  label: string,
  subLabel: string | undefined,
  kind: Keyboard3DKeyKind,
  wide: boolean,
): THREE.CanvasTexture {
  const theme = KEY_THEMES[kind];
  const w = wide ? 224 : 128;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // 鍵帽頂面微漸層
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, theme.bg);
  grad.addColorStop(1, '#0c0e13');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // 金屬鑲邊外框與細內框
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.strokeRect(13, 13, w - 26, h - 26);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (subLabel) {
    ctx.fillStyle = theme.fg;
    ctx.font = `700 ${label.length > 3 ? 38 : 42}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillText(label, w / 2, h * 0.41);
    ctx.fillStyle = theme.subFg;
    ctx.font = '600 22px "Noto Sans TC", sans-serif';
    ctx.fillText(subLabel, w / 2, h * 0.74);
  } else {
    ctx.fillStyle = theme.fg;
    ctx.font = '700 66px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(label, w / 2, h * 0.53);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createNameplateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 48;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1b150e';
  ctx.fillRect(0, 0, 512, 48);
  ctx.strokeStyle = '#cfa049';
  ctx.lineWidth = 3;
  ctx.strokeRect(3, 3, 506, 42);
  ctx.fillStyle = '#e6c278';
  ctx.font = '600 18px "IBM Plex Mono", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CIPHER ATELIER  ·  MECHANICAL INPUT DECK', 256, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function normalizeKeyLabel(raw: string): string {
  const up = raw.trim().toUpperCase();
  if (up === 'BACKSPACE' || up === 'BACK' || up === 'DEL') return 'DEL';
  if (up === 'CLEAR' || up === 'DELETE' || up === 'CLR') return 'CLR';
  if (up === 'ENTER' || up === 'RETURN' || up === 'SUBMIT') return 'ENTER';
  return up;
}

export class Keyboard3DRig {
  public readonly group = new THREE.Group();

  private readonly keys = new Map<string, KeyCapEntry>();
  private readonly hitMeshes: THREE.Mesh[] = [];
  private readonly textures: THREE.Texture[] = [];
  private readonly keyLight: THREE.PointLight;

  private targetOpen = 0;
  private openProgress = 0;
  private openVelocity = 0;

  private readonly closedPos = new THREE.Vector3(0, -0.62, -0.52);
  private readonly openPos = new THREE.Vector3(0, -0.225, -0.62);
  private readonly openRotX = 0.58;
  private readonly closedRotX = 1.15;

  constructor() {
    this.group.name = 'Keyboard3DRig';
    this.group.visible = false;
    this.group.position.copy(this.closedPos);
    this.group.rotation.set(this.closedRotX, 0, 0);

    const ebonyMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.52, metalness: 0.16 });
    const wellMat = new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.72, metalness: 0.25 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a446, roughness: 0.28, metalness: 0.84 });

    // 主黑檀木底座與凹陷鍵槽
    const chassisW = 0.78;
    const chassisD = 0.265;
    const chassisH = 0.032;

    const base = new THREE.Mesh(new THREE.BoxGeometry(chassisW, chassisH, chassisD), ebonyMat);
    base.position.set(0, -chassisH / 2, 0.004);
    this.group.add(base);

    const well = new THREE.Mesh(new THREE.BoxGeometry(chassisW - 0.036, 0.006, chassisD - 0.044), wellMat);
    well.position.set(0, 0.002, 0.006);
    this.group.add(well);

    // 四周黃銅精雕包邊
    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(chassisW + 0.012, 0.014, 0.014), brassMat);
    trimTop.position.set(0, 0.002, -chassisD / 2 + 0.004);
    const trimBot = trimTop.clone();
    trimBot.position.z = chassisD / 2 + 0.004;
    const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, chassisD + 0.012), brassMat);
    trimLeft.position.set(-chassisW / 2, 0.002, 0.004);
    const trimRight = trimLeft.clone();
    trimRight.position.x = chassisW / 2;
    this.group.add(trimTop, trimBot, trimLeft, trimRight);

    // 四角黃銅鉚釘
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.01, 12), brassMat);
        rivet.position.set(sx * (chassisW / 2 - 0.012), 0.008, sz * (chassisD / 2 - 0.012) + 0.004);
        this.group.add(rivet);
      }
    }

    // 頂部黃銅銘牌
    const plateTex = createNameplateTexture();
    this.textures.push(plateTex);
    const plateMat = new THREE.MeshStandardMaterial({
      map: plateTex,
      emissive: 0xffffff,
      emissiveMap: plateTex,
      emissiveIntensity: 0.25,
      roughness: 0.35,
      metalness: 0.45,
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.022), plateMat);
    plate.rotation.x = -Math.PI / 2;
    plate.position.set(0, 0.0095, -chassisD / 2 + 0.018);
    this.group.add(plate);

    // 鍵盤專屬柔暖補光（確保暗室章節中鍵帽字跡清晰銳利）
    this.keyLight = new THREE.PointLight(0xffe0a6, 0.95, 1.45, 1.5);
    this.keyLight.position.set(0, 0.26, 0.16);
    this.keyLight.visible = false;
    this.group.add(this.keyLight);

    // 3 排 QWERTY + DEL / CLR / ENTER 實體立體鍵帽佈局
    const specs = this.buildKeyLayout();
    for (const spec of specs) {
      this.createKeyCap(spec);
    }
  }

  private buildKeyLayout(): KeyLayoutSpec[] {
    const specs: KeyLayoutSpec[] = [];
    const pitch = 0.068;
    const keyW = 0.058;

    // Row 0: Q-P (10 鍵)
    const row0 = 'QWERTYUIOP';
    for (let i = 0; i < row0.length; i += 1) {
      specs.push({
        label: row0[i],
        x: -4.5 * pitch + i * pitch,
        z: -0.066,
        width: keyW,
        kind: 'letter',
      });
    }

    // Row 1: A-L (9 鍵) + DEL (琥珀金退格鍵)
    const row1 = 'ASDFGHJKL';
    const row1StartX = -0.304;
    for (let i = 0; i < row1.length; i += 1) {
      specs.push({
        label: row1[i],
        x: row1StartX + i * pitch,
        z: 0.004,
        width: keyW,
        kind: 'letter',
      });
    }
    specs.push({
      label: 'DEL',
      subLabel: '退格',
      x: 0.322,
      z: 0.004,
      width: 0.088,
      kind: 'del',
    });

    // Row 2: CLR (緋紅清除鍵) + Z-M (7 鍵) + ENTER (翡翠提交鍵)
    specs.push({
      label: 'CLR',
      subLabel: '清除',
      x: -0.312,
      z: 0.074,
      width: 0.084,
      kind: 'clr',
    });
    const row2 = 'ZXCVBNM';
    const row2StartX = -0.228;
    for (let i = 0; i < row2.length; i += 1) {
      specs.push({
        label: row2[i],
        x: row2StartX + i * pitch,
        z: 0.074,
        width: keyW,
        kind: 'letter',
      });
    }
    specs.push({
      label: 'ENTER',
      subLabel: '提交',
      x: 0.294,
      z: 0.074,
      width: 0.144,
      kind: 'enter',
    });

    return specs;
  }

  private createKeyCap(spec: KeyLayoutSpec): void {
    const theme = KEY_THEMES[spec.kind];
    const keyD = 0.056;
    const keyGroup = new THREE.Group();
    const baseY = 0.004;
    keyGroup.position.set(spec.x, baseY, spec.z);

    // 下層金屬斜切底座（bezel）
    const bezelMat = new THREE.MeshStandardMaterial({
      color: theme.bezelHex,
      roughness: 0.32,
      metalness: 0.8,
    });
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(spec.width, 0.011, keyD), bezelMat);
    bezel.position.y = 0.0055;
    keyGroup.add(bezel);

    // 上層立體斜角鍵帽本體
    const capMat = new THREE.MeshStandardMaterial({
      color: theme.capHex,
      roughness: 0.42,
      metalness: 0.25,
    });
    const cap = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.88, 0.014, keyD * 0.86), capMat);
    cap.position.y = 0.016;
    keyGroup.add(cap);

    // 頂面高解析字樣貼圖（帶微自發光確保清晰度）
    const tex = createKeyLegendTexture(spec.label, spec.subLabel, spec.kind, spec.width > 0.07);
    this.textures.push(tex);
    const baseEmissive = spec.kind === 'letter' ? 0.38 : 0.48;
    const topMat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: baseEmissive,
      roughness: 0.36,
      metalness: 0.15,
    });
    const topPlane = new THREE.Mesh(new THREE.PlaneGeometry(spec.width * 0.83, keyD * 0.8), topMat);
    topPlane.rotation.x = -Math.PI / 2;
    topPlane.position.y = 0.0235;
    keyGroup.add(topPlane);

    // 稍寬的隱形 Raycast 碰撞盒，確保桌面滑鼠與行動觸控皆好點擊
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.006, 0.032, keyD + 0.006),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitBox.position.y = 0.014;
    hitBox.userData.keyLabel = spec.label;
    keyGroup.add(hitBox);
    this.hitMeshes.push(hitBox);

    this.group.add(keyGroup);
    this.keys.set(spec.label, {
      label: spec.label,
      group: keyGroup,
      baseY,
      offsetY: 0,
      velocityY: 0,
      flash: 0,
      topMat,
      bezelMat,
      baseEmissive,
      baseBezelColor: theme.bezelHex,
      hovered: false,
    });
  }

  public isOpen(): boolean {
    return this.targetOpen > 0.5;
  }

  public setOpen(open: boolean): void {
    this.targetOpen = open ? 1 : 0;
    if (open) {
      this.group.visible = true;
      this.keyLight.visible = true;
    } else {
      this.setHoveredKey(null);
    }
  }

  public setHoveredKey(rawLabel: string | null): void {
    const label = rawLabel ? normalizeKeyLabel(rawLabel) : null;
    this.keys.forEach((entry, k) => {
      entry.hovered = label !== null && k === label;
    });
  }

  public pressKey(rawLabel: string): void {
    const label = normalizeKeyLabel(rawLabel);
    const entry = this.keys.get(label);
    if (!entry) return;
    entry.offsetY = -0.008;
    entry.velocityY = -0.26;
    entry.flash = 1;
  }

  public hitTest(raycaster: THREE.Raycaster): string | null {
    if (!this.group.visible || this.openProgress < 0.25) return null;
    const hits = raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length === 0) return null;
    const label = hits[0].object.userData.keyLabel as string | undefined;
    return label ?? null;
  }

  public update(dt: number, cameraAspect = 1.6, reducedMotion = false): void {
    if (reducedMotion) {
      this.openProgress = this.targetOpen;
      this.openVelocity = 0;
    } else {
      // 彈簧阻尼彈出／收回動畫
      const stiffness = 135;
      const damping = 19;
      const force = (this.targetOpen - this.openProgress) * stiffness;
      this.openVelocity += (force - this.openVelocity * damping) * dt;
      this.openProgress += this.openVelocity * dt;
      if (Math.abs(this.targetOpen - this.openProgress) < 0.001 && Math.abs(this.openVelocity) < 0.002) {
        this.openProgress = this.targetOpen;
        this.openVelocity = 0;
      }
    }

    const clamped = Math.max(-0.04, Math.min(1.04, this.openProgress));
    if (this.targetOpen === 0 && this.openProgress <= 0.005) {
      this.group.visible = false;
      this.keyLight.visible = false;
      return;
    }

    this.group.visible = true;
    this.keyLight.visible = true;

    // 依視窗寬高比自適應縮放，讓窄螢幕／手機也能完整顯示全鍵盤
    const baseWidth = 0.82;
    const visibleWidthAtZ = 2 * 0.62 * Math.tan(THREE.MathUtils.degToRad(34)) * Math.max(0.45, cameraAspect);
    const fitScale = Math.max(0.52, Math.min(1.0, (visibleWidthAtZ * 0.92) / baseWidth));
    this.group.scale.setScalar(fitScale);

    // 依縮放微調高度，確保鍵盤始終貼齊螢幕下緣且不遮擋密碼機
    const yOpen = -0.225 - (1 - fitScale) * 0.06;
    this.group.position.set(
      0,
      THREE.MathUtils.lerp(this.closedPos.y, yOpen, clamped),
      THREE.MathUtils.lerp(this.closedPos.z, this.openPos.z, clamped),
    );
    this.group.rotation.set(THREE.MathUtils.lerp(this.closedRotX, this.openRotX, clamped), 0, 0);

    // 單鍵物理下壓、懸停浮升與彈簧回彈動畫
    const keyStiffness = 260;
    const keyDamping = 22;
    this.keys.forEach((entry) => {
      const targetRestOffset = entry.hovered ? 0.0024 : 0;
      if (Math.abs(entry.offsetY - targetRestOffset) > 0.0001 || Math.abs(entry.velocityY) > 0.0005) {
        const accel = -(entry.offsetY - targetRestOffset) * keyStiffness - entry.velocityY * keyDamping;
        entry.velocityY += accel * dt;
        entry.offsetY += entry.velocityY * dt;
        entry.offsetY = Math.max(-0.017, Math.min(0.005, entry.offsetY));
        entry.group.position.y = entry.baseY + entry.offsetY;
      } else {
        entry.offsetY = targetRestOffset;
        entry.velocityY = 0;
        entry.group.position.y = entry.baseY + targetRestOffset;
      }

      if (entry.flash > 0) {
        entry.flash = Math.max(0, entry.flash - dt * 5.5);
      }
      entry.topMat.emissiveIntensity = entry.baseEmissive + entry.flash * 0.72 + (entry.hovered ? 0.24 : 0);
      entry.bezelMat.emissive.setHex(entry.hovered ? entry.baseBezelColor : 0x000000);
      entry.bezelMat.emissiveIntensity = entry.hovered ? 0.65 + entry.flash * 0.5 : entry.flash * 0.35;
    });
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mat = obj.material as THREE.Material | THREE.Material[];
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat.dispose();
      }
    });
    for (const tex of this.textures) {
      tex.dispose();
    }
    this.textures.length = 0;
    this.keys.clear();
    this.hitMeshes.length = 0;
  }
}
