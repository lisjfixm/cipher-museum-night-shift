import * as THREE from 'three';
import { HUB, hubDoorLayout, hubWindowBays } from './hub';

export interface LobbyAtmosphere {
  group: THREE.Group;
  textures: THREE.Texture[];
  update: (elapsed: number, reducedMotion: boolean) => void;
}

function radialPoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** 月光光束貼圖：沿長度由亮漸隱，橫向以窗欞條紋與柔邊構成。 */
function shaftTexture(stripes: number): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    const along = 1 - y / (h - 1);
    const fade = Math.pow(along, 1.35);
    for (let x = 0; x < w; x += 1) {
      const u = x / (w - 1);
      const edge = Math.min(1, Math.min(u, 1 - u) * 6);
      const band = stripes > 0 ? 0.55 + 0.45 * Math.max(0, Math.sin(u * Math.PI * stripes) ** 2) : 1;
      const v = Math.round(255 * fade * edge * band);
      const i = (y * w + x) * 4;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function additiveMaterial(map: THREE.Texture, color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/** 大廳氛圍層：南窗斜射月光束、地面月光與暖光光池、門前光暈。不新增任何動態光源，維持 60FPS。 */
export function buildLobbyAtmosphere(doorAccents: number[]): LobbyAtmosphere {
  const group = new THREE.Group();
  const textures: THREE.Texture[] = [];
  const pool = radialPoolTexture();
  const softShaft = shaftTexture(0);
  const barShaft = shaftTexture(5);
  textures.push(pool, softShaft, barShaft);

  const shaftMats: { mat: THREE.MeshBasicMaterial; base: number; phase: number }[] = [];
  const floorY = 0.025;
  const reach = 11;

  hubWindowBays().forEach((bay, i) => {
    const topY = bay.sillY + bay.height - 0.3;
    const x0 = bay.x - bay.width / 2;
    const x1 = bay.x + bay.width / 2;
    const zTop = bay.z - 0.15;
    const zFloor = bay.z - reach;

    const positions = new Float32Array([
      x0, topY, zTop,
      x1, topY, zTop,
      x1, floorY, zFloor,
      x0, floorY, zFloor,
    ]);
    // v=1 為窗端（最亮），v=0 為地面端（漸隱）
    const uvs = new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);

    const soft = new THREE.Mesh(geo, additiveMaterial(softShaft, 0x8fa8e8, 0.22));
    const bars = new THREE.Mesh(geo, additiveMaterial(barShaft, 0xb4c8ff, 0.14));
    soft.renderOrder = 3;
    bars.renderOrder = 3;
    group.add(soft, bars);
    shaftMats.push({ mat: soft.material as THREE.MeshBasicMaterial, base: 0.22, phase: i * 1.7 });
    shaftMats.push({ mat: bars.material as THREE.MeshBasicMaterial, base: 0.14, phase: i * 1.7 + 0.8 });

    const landing = new THREE.Mesh(
      new THREE.PlaneGeometry(bay.width * 1.25, 6.5),
      additiveMaterial(pool, 0x7f9ae0, 0.3),
    );
    landing.rotation.x = -Math.PI / 2;
    landing.position.set(bay.x, floorY, bay.z - 6.2);
    landing.renderOrder = 2;
    group.add(landing);
  });

  const centerPool = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 13),
    additiveMaterial(pool, 0xffd9a0, 0.2),
  );
  centerPool.rotation.x = -Math.PI / 2;
  centerPool.position.set(0, floorY + 0.002, -8);
  centerPool.renderOrder = 2;
  group.add(centerPool);

  hubDoorLayout().forEach((d, i) => {
    const accent = doorAccents[i] ?? 0xd9a441;
    const doorPool = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.6),
      additiveMaterial(pool, new THREE.Color(accent).lerp(new THREE.Color(0xffe2b0), 0.55).getHex(), 0.2),
    );
    doorPool.rotation.x = -Math.PI / 2;
    doorPool.position.set(d.x + d.nx * 1.7, floorY + 0.004, d.z + d.nz * 1.7);
    doorPool.renderOrder = 2;
    group.add(doorPool);
  });

  // 天花藻井下方的暖色柔光暈，呼應燈帶
  const ceilingGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(HUB.halfW * 1.6, 12),
    additiveMaterial(pool, 0xffe3b0, 0.05),
  );
  ceilingGlow.rotation.x = Math.PI / 2;
  ceilingGlow.position.set(0, HUB.wallH - 0.08, -8);
  ceilingGlow.renderOrder = 2;
  group.add(ceilingGlow);

  return {
    group,
    textures,
    update(elapsed, reducedMotion) {
      if (reducedMotion) return;
      for (const s of shaftMats) {
        s.mat.opacity = s.base * (0.82 + 0.18 * Math.sin(elapsed * 0.45 + s.phase));
      }
    },
  };
}
