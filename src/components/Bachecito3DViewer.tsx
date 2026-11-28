import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

type CameraPreset = 'auto' | 'front' | 'side' | 'top';

export function Bachecito3DViewer() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasHostRef = useRef<HTMLDivElement | null>(null);

  const [autoRotate, setAutoRotate] = useState(true);
  const [activePreset, setActivePreset] = useState<CameraPreset>('auto');
  const [scanActive, setScanActive] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const controlsApiRef = useRef<{
    toggleAuto: () => void;
    goTo: (yaw: number, pitch: number, preset: CameraPreset) => void;
    toggleScan: () => void;
  } | null>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    const outer = containerRef.current;
    if (!host || !outer) return;

    // Software WebGL detection guard (threejs/SKILL.md)
    const probeCanvas = document.createElement('canvas');
    const gl2 = probeCanvas.getContext('webgl2');
    const dbg = gl2?.getExtension('WEBGL_debug_renderer_info');
    const glRendererName = dbg
      ? String(gl2?.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(glRendererName);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const cv = renderer.domElement;
    cv.style.width = '100%';
    cv.style.height = '100%';
    cv.style.display = 'block';
    cv.style.touchAction = 'none';
    cv.style.cursor = 'grab';
    host.appendChild(cv);

    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(34, 1, 0.1, 100);

    const texturesToDispose: THREE.Texture[] = [];
    const geometriesToDispose: THREE.BufferGeometry[] = [];
    const materialsToDispose: THREE.Material[] = [];

    const trackTex = <T extends THREE.Texture>(t: T): T => {
      texturesToDispose.push(t);
      return t;
    };

    // Studio reflection environment (faithful to BACHECITO 3D specification)
    const envScene = new THREE.Scene();
    envScene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(30, 24, 14),
        new THREE.MeshBasicMaterial({ color: 0x76849a, side: THREE.BackSide })
      )
    );
    const addPanel = (w: number, h: number, x: number, y: number, z: number, color: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    };
    addPanel(18, 9, 0, 14, 7, 0xffffff);
    addPanel(7, 12, -14, 3, 6, 0xffffff);
    addPanel(7, 12, 14, 2, 4, 0xfff0cf);
    addPanel(16, 3, 0, -9, 9, 0x3f4c5f);
    addPanel(10, 6, 0, 4, -14, 0xdfe8f5);
    addPanel(16, 0.6, 0, 8, -10, 0xffffff);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(envScene, 0.03);
    scene.environment = envRT.texture;
    pmrem.dispose();
    envScene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
    keyLight.position.set(4, 8, 6);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0004;
      Object.assign(keyLight.shadow.camera, {
        left: -6,
        right: 6,
        top: 6,
        bottom: -6,
        near: 0.5,
        far: 30,
      });
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xaad0ff, 0.32);
    fillLight.position.set(-5, 2, -4);
    scene.add(fillLight);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.ShadowMaterial({ opacity: 0.28 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2.9;
    ground.receiveShadow = !isSoftwareGl;
    scene.add(ground);

    // Materials
    const PM = (color: number, opts?: THREE.MeshPhysicalMaterialParameters) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.34,
        metalness: 0,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
        ...opts,
      });

    const createCanvas = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    };

    const white = PM(0xf1f2f5, { roughness: 0.3, clearcoat: 0.9 });
    const yellow = PM(0xffc400, { roughness: 0.3 });
    const black = PM(0x121519, { roughness: 0.28, clearcoat: 0.6 });
    const grey = PM(0x39404a, { roughness: 0.4 });
    const metal = PM(0x2a2f36, { metalness: 0.9, roughness: 0.28, clearcoat: 0.2 });

    const carbonTex = (() => {
      const c = createCanvas(128, 128);
      const x = c.getContext('2d')!;
      for (let i = 0; i < 16; i++) {
        for (let j = 0; j < 16; j++) {
          x.fillStyle = (i + j) % 2 ? '#262a31' : '#0c0e11';
          x.fillRect(i * 8, j * 8, 8, 8);
          x.fillStyle = 'rgba(255,255,255,.07)';
          x.fillRect(i * 8, j * 8 + ((i + j) % 2 ? 0 : 4), 8, 2);
        }
      }
      const t = trackTex(new THREE.CanvasTexture(c));
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    })();

    const carbon = (rx: number, ry: number) => {
      const t = trackTex(carbonTex.clone());
      t.needsUpdate = true;
      t.repeat.set(rx, ry);
      return PM(0xffffff, {
        map: t,
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        metalness: 0.2,
      });
    };

    // Geometry utilities
    function rr(w: number, h: number, r: number) {
      const s = new THREE.Shape();
      const x = -w / 2;
      const y = -h / 2;
      s.moveTo(x + r, y);
      s.lineTo(x + w - r, y);
      s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r);
      s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h);
      s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r);
      s.quadraticCurveTo(x, y, x + r, y);
      return s;
    }

    function bend(g: THREE.BufferGeometry, a: number, b: number) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        const y = p.getY(i);
        p.setZ(i, p.getZ(i) - (a * x * x + b * y * y));
      }
      p.needsUpdate = true;
      g.computeVertexNormals();
    }

    const shellRadius = new THREE.Vector3(1.3, 0.86, 1.16);
    function onShell(elDeg: number, azDeg: number) {
      const el = (elDeg * Math.PI) / 180;
      const az = (azDeg * Math.PI) / 180;
      const p = new THREE.Vector3(
        shellRadius.x * Math.cos(el) * Math.sin(az),
        shellRadius.y * Math.sin(el),
        shellRadius.z * Math.cos(el) * Math.cos(az)
      );
      const n = new THREE.Vector3(
        p.x / (shellRadius.x * shellRadius.x),
        p.y / (shellRadius.y * shellRadius.y),
        p.z / (shellRadius.z * shellRadius.z)
      ).normalize();
      return { p, n };
    }

    function place(m: THREE.Object3D, el: number, az: number, off: number) {
      const s = onShell(el, az);
      m.position.copy(s.p).addScaledVector(s.n, off);
      m.lookAt(m.position.clone().add(s.n));
    }

    const bio = new THREE.Group();
    scene.add(bio);

    const addMesh = <T extends THREE.Object3D>(
      m: T,
      x: number,
      y: number,
      z: number,
      parent?: THREE.Object3D
    ): T => {
      m.position.set(x, y, z);
      (parent || bio).add(m);
      return m;
    };

    // Fuselage: white upper shell + carbon lower shell + yellow seam & rear strip
    const cut = Math.PI * 0.56;
    const topShell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, cut),
      white
    );
    topShell.scale.copy(shellRadius);
    bio.add(topShell);

    const lowShell = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 36, 0, Math.PI * 2, cut, Math.PI - cut),
      carbon(10, 5)
    );
    lowShell.scale.copy(shellRadius);
    bio.add(lowShell);

    const seam = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 12, 112), yellow);
    seam.scale.set(shellRadius.x * Math.sin(cut), shellRadius.z * Math.sin(cut), 1);
    seam.rotation.x = Math.PI / 2;
    seam.position.y = shellRadius.y * Math.cos(cut);
    bio.add(seam);

    const rearStripe = new THREE.Mesh(
      new THREE.SphereGeometry(1, 48, 12, Math.PI * 0.78, Math.PI * 0.44, 0.9, 0.16),
      yellow
    );
    rearStripe.scale.set(
      shellRadius.x * 1.004,
      shellRadius.y * 1.004,
      shellRadius.z * 1.004
    );
    bio.add(rearStripe);

    // Frontal yellow arch
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(0.9, 0.06, 20, 64, Math.PI * 0.64),
      yellow
    );
    arch.scale.z = 1.8;
    arch.rotation.z = Math.PI / 2 - Math.PI * 0.32;
    arch.rotation.x = -0.1;
    arch.position.set(0, -0.02, 0.4);
    bio.add(arch);

    // Visor & cached procedural faces (normal, blink, scan)
    const bezelGeom = new THREE.ExtrudeGeometry(rr(2.0, 1.08, 0.4), {
      depth: 0.4,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.06,
      bevelSegments: 6,
      curveSegments: 20,
    });
    bend(bezelGeom, 0.34, 0.7);
    addMesh(new THREE.Mesh(bezelGeom, black), 0, -0.05, 0.74);

    function createFaceTexture(mode: 0 | 1 | 2) {
      const c = createCanvas(1024, 560);
      const x = c.getContext('2d')!;
      const g = x.createLinearGradient(0, 0, 0, 560);
      g.addColorStop(0, '#1a1d24');
      g.addColorStop(0.5, '#08090c');
      g.addColorStop(1, '#13151a');
      x.fillStyle = g;
      x.beginPath();
      if (typeof x.roundRect === 'function') {
        x.roundRect(0, 0, 1024, 560, 150);
      } else {
        x.rect(0, 0, 1024, 560);
      }
      x.fill();

      const col = mode === 2 ? '#7fe3ff' : '#ffd23a';
      const glow = mode === 2 ? '#27b7ff' : '#ffa400';
      x.lineCap = 'round';
      x.strokeStyle = col;
      x.shadowColor = glow;
      x.shadowBlur = 30;
      x.lineWidth = 30;
      for (const cx of [290, 734]) {
        x.beginPath();
        if (mode === 1) {
          x.moveTo(cx - 80, 225);
          x.lineTo(cx + 80, 225);
        } else {
          x.arc(cx, 250, 88, Math.PI * 1.1, Math.PI * 1.9);
        }
        x.stroke();
      }
      x.beginPath();
      x.arc(512, 290, 105, Math.PI * 0.2, Math.PI * 0.8);
      x.stroke();

      x.shadowBlur = 0;
      x.fillStyle = 'rgba(255,92,110,.8)';
      for (const cx of [165, 859]) {
        for (let i = -3; i <= 3; i++) {
          for (let j = -2; j <= 2; j++) {
            if ((i * i) / 9 + (j * j) / 4 > 1) continue;
            x.beginPath();
            x.arc(cx + i * 11, 345 + j * 11, 4, 0, Math.PI * 2);
            x.fill();
          }
        }
      }

      const t = trackTex(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    }

    const faceTextures: Record<0 | 1 | 2, THREE.CanvasTexture> = {
      0: createFaceTexture(0),
      1: createFaceTexture(1),
      2: createFaceTexture(2),
    };

    const faceMaterial = new THREE.MeshBasicMaterial({
      map: faceTextures[0],
      transparent: true,
      toneMapped: false,
    });
    const faceGeom = new THREE.PlaneGeometry(1.76, 0.9, 40, 24);
    bend(faceGeom, 0.34, 0.7);
    addMesh(new THREE.Mesh(faceGeom, faceMaterial), 0, -0.05, 1.205);
    addMesh(
      new THREE.Mesh(
        faceGeom.clone(),
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.05,
          depthWrite: false,
        })
      ),
      0,
      -0.05,
      1.21
    );

    // Top logo decal (BACHE pin + ACHE)
    (() => {
      const c = createCanvas(768, 240);
      const x = c.getContext('2d')!;
      x.fillStyle = '#ffc400';
      x.beginPath();
      x.arc(92, 92, 54, Math.PI, 0);
      x.quadraticCurveTo(146, 140, 92, 196);
      x.quadraticCurveTo(38, 140, 38, 92);
      x.fill();
      x.fillStyle = '#f1f2f5';
      x.beginPath();
      x.arc(92, 96, 20, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = '#14171c';
      x.font = 'italic 900 132px Arial Black,Arial,sans-serif';
      x.textBaseline = 'middle';
      x.fillText('ACHE', 150, 112);
      x.fillStyle = '#ffc400';
      x.beginPath();
      x.moveTo(150, 190);
      x.quadraticCurveTo(400, 160, 726, 176);
      x.lineTo(726, 196);
      x.quadraticCurveTo(400, 184, 150, 212);
      x.fill();
      const t = trackTex(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.3),
        new THREE.MeshStandardMaterial({
          map: t,
          transparent: true,
          roughness: 0.4,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      );
      place(m, 53, 0, 0.012);
      bio.add(m);
    })();

    // Lateral blue optical sensors
    [-1, 1].forEach((side) => {
      const g = new THREE.Group();
      const a = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), black);
      const b = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.095, 32), metal);
      const l = new THREE.Mesh(
        new THREE.CircleGeometry(0.03, 16),
        new THREE.MeshBasicMaterial({ color: 0x4aa8ff })
      );
      l.position.z = 0.003;
      g.add(a, b, l);
      place(g, 46, side * 62, 0.01);
      bio.add(g);
    });

    // Ventilation grille
    (() => {
      const c = createCanvas(128, 96);
      const x = c.getContext('2d')!;
      x.fillStyle = '#d9dde3';
      x.fillRect(0, 0, 128, 96);
      x.fillStyle = '#15181d';
      for (let i = 0; i < 7; i++) x.fillRect(10, 8 + i * 12, 108, 6);
      const t = trackTex(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 0.36),
        new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })
      );
      place(m, 4, -82, 0.008);
      bio.add(m);
    })();

    // Extruded yellow pin emblem
    (() => {
      const s = new THREE.Shape();
      s.moveTo(0, -0.5);
      s.bezierCurveTo(-0.08, -0.24, -0.3, -0.12, -0.3, 0.14);
      s.absarc(0, 0.14, 0.3, Math.PI, 0, true);
      s.bezierCurveTo(0.3, -0.12, 0.08, -0.24, 0, -0.5);
      const h = new THREE.Path();
      h.absarc(0, 0.14, 0.12, 0, Math.PI * 2, true);
      s.holes.push(h);
      const m = new THREE.Mesh(
        new THREE.ExtrudeGeometry(s, {
          depth: 0.04,
          bevelEnabled: true,
          bevelThickness: 0.025,
          bevelSize: 0.025,
          bevelSegments: 4,
          curveSegments: 24,
        }),
        yellow
      );
      m.scale.setScalar(0.8);
      place(m, -4, 80, -0.01);
      bio.add(m);
    })();

    // GPS pedestal & dual antennas
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.34, 20), grey), 0, 0.8, -0.6);
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.1, 48), white), 0, 1.0, -0.6);
    addMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.02, 12, 48), yellow),
      0,
      0.95,
      -0.6
    ).rotation.x = Math.PI / 2;
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 40), grey), 0, 1.06, -0.6);
    [-1, 1].forEach((side) => {
      const ant = addMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.9, 12), black),
        side * 0.62,
        0.9,
        -0.78
      );
      ant.rotation.z = -side * 0.28;
      addMesh(
        new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), yellow),
        side * 0.62 + side * 0.125,
        1.34,
        -0.78
      );
    });

    // Arms, motors & propellers
    const rotors: Array<{ r: THREE.Group; dir: number }> = [];
    const navs: Array<{ m: THREE.Mesh; strobe: boolean; i: number }> = [];
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, -0.07);
    bladeShape.bezierCurveTo(0.3, -0.11, 0.7, -0.14, 1.0, -0.1);
    bladeShape.lineTo(1.05, 0);
    bladeShape.bezierCurveTo(0.9, 0.1, 0.5, 0.14, 0, 0.08);
    bladeShape.lineTo(0, -0.07);
    const bladeGeom = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.016, bevelEnabled: false });

    const buildProp = (mat: THREE.Material) => {
      const g = new THREE.Group();
      [0, Math.PI].forEach((rot) => {
        const p = new THREE.Group();
        p.rotation.y = rot;
        const m = new THREE.Mesh(bladeGeom, mat);
        m.rotation.x = Math.PI / 2;
        const q = new THREE.Group();
        q.rotation.x = 0.22;
        q.add(m);
        p.add(q);
        g.add(p);
      });
      return g;
    };

    const bladeMat = PM(0x15181d, { roughness: 0.35 });
    const armConfigs: Array<[number, number]> = [
      [-0.6, -1],
      [0.6, 1],
      [Math.PI + 0.6, 1],
      [Math.PI - 0.6, -1],
    ];

    armConfigs.forEach(([theta, dir], i) => {
      const g = new THREE.Group();
      g.rotation.y = theta;
      g.position.y = -0.1;
      const pv = new THREE.Group();
      pv.rotation.z = i < 2 ? -0.07 : -0.03;
      g.add(pv);

      const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.21, 0.55, 40), white);
      clamp.rotation.z = -Math.PI / 2;
      clamp.scale.set(1, 1, 0.8);
      addMesh(clamp, 0.95, 0, 0, pv);

      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.18, 32), yellow), 1.3, 0, 0, pv).rotation.z =
        Math.PI / 2;

      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, 0.95, 28),
        carbon(2, 5)
      );
      tube.rotation.z = -Math.PI / 2;
      addMesh(tube, 1.68, 0, 0, pv);

      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.2, 40), grey), 2.2, 0, 0, pv);
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.12, 40), metal), 2.2, 0.16, 0, pv);
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.26, 48), metal), 2.2, 0.33, 0, pv);
      [0.25, 0.33, 0.41].forEach((yy) => {
        addMesh(new THREE.Mesh(new THREE.TorusGeometry(0.272, 0.012, 10, 48), black), 2.2, yy, 0, pv).rotation.x =
          Math.PI / 2;
      });
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 40), yellow), 2.2, 0.47, 0, pv);
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.1, 24), black), 2.2, 0.54, 0, pv);
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 6), metal), 2.2, 0.62, 0, pv);

      addMesh(
        new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.016, 10, 48),
          new THREE.MeshBasicMaterial({ color: 0xffa51a, toneMapped: false })
        ),
        2.2,
        0.17,
        0,
        pv
      ).rotation.x = Math.PI / 2;

      const navLed = addMesh(
        new THREE.Mesh(
          new THREE.SphereGeometry(0.05, 12, 10),
          new THREE.MeshBasicMaterial({
            color: i === 0 ? 0xff2a2a : i === 1 ? 0x2aff6a : 0xffffff,
            toneMapped: false,
          })
        ),
        2.2,
        -0.14,
        0,
        pv
      );
      navs.push({ m: navLed, strobe: i > 1, i });

      const r = new THREE.Group();
      r.position.set(2.2, 0.58, 0);
      r.add(buildProp(bladeMat));
      [0.14, 0.09, 0.05].forEach((opacity, k) => {
        const ghostMat = bladeMat.clone();
        ghostMat.transparent = true;
        ghostMat.opacity = opacity + 0.04;
        ghostMat.depthWrite = false;
        const gp = buildProp(ghostMat);
        gp.rotation.y = -(k + 1) * 0.16 * dir;
        r.add(gp);
      });
      const halo = new THREE.Mesh(
        new THREE.CircleGeometry(1.06, 56),
        new THREE.MeshBasicMaterial({
          color: 0x9aa3af,
          transparent: true,
          opacity: 0.06,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      halo.rotation.x = -Math.PI / 2;
      r.add(halo);

      pv.add(r);
      rotors.push({ r, dir });
      bio.add(g);
    });

    // Landing gear
    [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ].forEach(([sx, sz]) => {
      const g = new THREE.Group();
      g.position.set(sx * 0.62, -0.45, sz * 0.5);
      g.rotation.z = sx * 0.42;
      g.rotation.x = -sz * 0.22;
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.35, 18), carbon(1, 4)), 0, -0.68, 0, g);
      addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 18), yellow), 0, -0.12, 0, g);
      const foot = addMesh(new THREE.Mesh(new THREE.SphereGeometry(0.12, 18, 12), black), 0, -1.38, 0, g);
      foot.scale.y = 0.6;
      bio.add(g);
    });

    // 3-axis camera gimbal
    const CY = -1.42;
    const CZ = 0.25;
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.24, 40), black), 0, -0.8, CZ);
    addMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 10, 40), yellow),
      0,
      -0.9,
      CZ
    ).rotation.x = Math.PI / 2;
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.2, 16), metal), 0, -0.98, CZ);
    addMesh(new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.05, 18, 48, Math.PI), black), 0, CY, CZ);
    [-1, 1].forEach((side) => {
      const m = addMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 28), metal),
        side * 0.52,
        CY,
        CZ
      );
      m.rotation.z = Math.PI / 2;
    });
    const camBody = addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.66, 48), grey), 0, CY, CZ);
    camBody.rotation.x = Math.PI / 2;
    addMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 0.36, 48), black), 0, CY, CZ + 0.5).rotation.x =
      Math.PI / 2;
    addMesh(new THREE.Mesh(new THREE.TorusGeometry(0.325, 0.022, 12, 48), yellow), 0, CY, CZ + 0.34);
    addMesh(new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.03, 14, 48), metal), 0, CY, CZ + 0.69);

    (() => {
      const c = createCanvas(256, 256);
      const x = c.getContext('2d')!;
      const g = x.createRadialGradient(110, 100, 8, 128, 128, 128);
      g.addColorStop(0, '#5b6fd0');
      g.addColorStop(0.3, '#1a2552');
      g.addColorStop(0.75, '#07091a');
      g.addColorStop(1, '#000');
      x.fillStyle = g;
      x.beginPath();
      x.arc(128, 128, 128, 0, Math.PI * 2);
      x.fill();
      x.strokeStyle = 'rgba(150,120,230,.4)';
      x.lineWidth = 5;
      for (const r of [98, 70, 44]) {
        x.beginPath();
        x.arc(128, 128, r, 0, Math.PI * 2);
        x.stroke();
      }
      x.strokeStyle = 'rgba(80,220,160,.35)';
      x.beginPath();
      x.arc(128, 128, 84, 0, Math.PI * 2);
      x.stroke();
      x.fillStyle = 'rgba(255,255,255,.8)';
      x.beginPath();
      x.ellipse(92, 84, 22, 11, -0.7, 0, Math.PI * 2);
      x.fill();
      const t = trackTex(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      addMesh(
        new THREE.Mesh(
          new THREE.CircleGeometry(0.28, 48),
          new THREE.MeshBasicMaterial({ map: t, toneMapped: false })
        ),
        0,
        CY,
        CZ + 0.695
      );
    })();

    // Scanner beam cone
    const scanConeMat = new THREE.MeshBasicMaterial({
      color: 0x4cc9ff,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const scanWireMat = new THREE.MeshBasicMaterial({
      color: 0x8fe3ff,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const scanConeMesh = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 48, 1, true), scanConeMat);
    const scanWireMesh = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.4, 24, 6, true), scanWireMat);
    const scanGroup = new THREE.Group();
    scanGroup.position.set(0, -2.7, 0.4);
    scanGroup.visible = false;
    scanGroup.add(scanConeMesh, scanWireMesh);
    bio.add(scanGroup);

    bio.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        geometriesToDispose.push(obj.geometry);
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => materialsToDispose.push(m));
        } else {
          materialsToDispose.push(obj.material);
        }
        if (
          !isSoftwareGl &&
          !obj.material.transparent &&
          !('wireframe' in obj.material && obj.material.wireframe) &&
          obj.material.type !== 'MeshBasicMaterial'
        ) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      }
    });
    bio.scale.setScalar(0.88);

    // Mutable interaction state (isolated from React renders)
    let yaw = 0.55;
    let pitch = 0.12;
    let targetYaw: number | null = null;
    let targetPitch = 0;
    let vel = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let auto = true;
    let zoom = 1;
    let targetZoom = 1;
    let baseDist = 9.6;
    let scanOn = false;
    let pinchDist = 0;
    let blinkTimeout: number | null = null;

    controlsApiRef.current = {
      toggleAuto: () => {
        auto = !auto;
        targetYaw = null;
        setAutoRotate(auto);
        if (auto) setActivePreset('auto');
      },
      goTo: (nextYaw: number, nextPitch: number, preset: CameraPreset) => {
        auto = false;
        targetYaw = nextYaw;
        targetPitch = nextPitch;
        setAutoRotate(false);
        setActivePreset(preset);
      },
      toggleScan: () => {
        scanOn = !scanOn;
        scanGroup.visible = scanOn;
        faceMaterial.map = faceTextures[scanOn ? 2 : 0];
        setScanActive(scanOn);
      },
    };

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      targetYaw = null;
      auto = false;
      setAutoRotate(false);
      cv.style.cursor = 'grabbing';
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointers
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      vel = (e.clientX - lastX) * 0.008;
      yaw += vel;
      pitch = Math.max(-0.6, Math.min(0.95, pitch + (e.clientY - lastY) * 0.005));
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerUp = () => {
      dragging = false;
      cv.style.cursor = 'grab';
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      targetZoom = Math.max(0.62, Math.min(1.45, targetZoom + e.deltaY * 0.0008));
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (pinchDist) {
          targetZoom = Math.max(0.62, Math.min(1.45, targetZoom - (d - pinchDist) * 0.004));
        }
        pinchDist = d;
      }
    };

    const onTouchEnd = () => {
      pinchDist = 0;
    };

    cv.addEventListener('pointerdown', onPointerDown);
    cv.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    cv.addEventListener('wheel', onWheel, { passive: false });
    cv.addEventListener('touchmove', onTouchMove, { passive: true });
    cv.addEventListener('touchend', onTouchEnd);

    const handleResize = () => {
      const w = Math.max(240, outer.clientWidth);
      const h = Math.max(220, outer.clientHeight);
      const aspect = w / h;
      renderer.setSize(w, h, false);
      cam.aspect = aspect;
      cam.fov = aspect < 0.85 ? 42 : 34;
      cam.updateProjectionMatrix();
      baseDist = Math.max(
        9.4,
        4.35 / (Math.tan((cam.fov * Math.PI) / 360) * Math.max(0.75, aspect))
      );
    };

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(outer);
    handleResize();

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let nextBlink = 2.5;
    let rafId = 0;
    let softTimerId: number | null = null;
    let disposed = false;

    const tick = () => {
      if (disposed) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (auto) {
        yaw += dt * 0.35;
      } else if (!dragging) {
        if (targetYaw !== null) {
          yaw = THREE.MathUtils.damp(yaw, targetYaw, 5.5, dt);
          pitch = THREE.MathUtils.damp(pitch, targetPitch, 5.5, dt);
        } else {
          yaw += vel;
          vel *= Math.pow(0.06, dt);
        }
      }

      zoom = THREE.MathUtils.damp(zoom, targetZoom, 6.5, dt);
      bio.rotation.y = yaw;
      bio.rotation.x = pitch;

      if (!reduceMotion) {
        const hover = Math.sin(t * 1.5);
        bio.position.y = 0.45 + hover * 0.07;
        bio.rotation.z = Math.sin(t * 1.05) * 0.025;
        if (t > nextBlink) {
          nextBlink = t + 3 + Math.random() * 2.5;
          faceMaterial.map = faceTextures[1];
          blinkTimeout = window.setTimeout(() => {
            if (!disposed) {
              faceMaterial.map = faceTextures[scanOn ? 2 : 0];
            }
          }, 140);
        }
      } else {
        bio.position.y = 0.45;
      }

      if (scanGroup.visible) {
        scanConeMat.opacity = 0.18 + 0.07 * Math.sin(t * 5);
        scanWireMesh.rotation.y = t * 0.8;
      }

      for (let i = 0; i < rotors.length; i++) {
        rotors[i].r.rotation.y = t * 42 * rotors[i].dir;
      }
      for (let i = 0; i < navs.length; i++) {
        const n = navs[i];
        n.m.visible = n.strobe ? (t * 1.1 + n.i * 0.3) % 1 < 0.12 : true;
      }

      cam.position.set(0, 0.45, baseDist * zoom);
      cam.lookAt(0, -0.35, 0);
      renderer.render(scene, cam);

      if (isSoftwareGl) {
        softTimerId = window.setTimeout(() => {
          rafId = requestAnimationFrame(tick);
        }, 32);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      controlsApiRef.current = null;
      cancelAnimationFrame(rafId);
      if (softTimerId !== null) window.clearTimeout(softTimerId);
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
      resizeObserver.disconnect();
      cv.removeEventListener('pointerdown', onPointerDown);
      cv.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      cv.removeEventListener('wheel', onWheel);
      cv.removeEventListener('touchmove', onTouchMove);
      cv.removeEventListener('touchend', onTouchEnd);

      ground.geometry.dispose();
      (ground.material as THREE.Material).dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      envRT.dispose();
      renderer.dispose();
      if (cv.parentNode === host) {
        host.removeChild(cv);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div className="w-full h-[280px] rounded-xl bg-[#111722] border border-white/10 flex flex-col items-center justify-center p-4 text-center">
        <img
          src="/assets/aistudio/file_000000001194820ea599b8c2a1f8d84e_ba9e2c94.png"
          alt="BACHECITO, dron de BACHE"
          className="w-52 h-40 object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.5)]"
        />
        <span className="text-[11px] text-slate-300 mt-2">Vista BACHECITO</span>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[300px] sm:h-[330px] rounded-xl overflow-hidden border border-white/15 select-none"
      style={{
        background: 'radial-gradient(ellipse at 50% 38%, #2c384a 0%, #151c27 65%, #0d121a 100%)',
      }}
    >
      <div ref={canvasHostRef} className="absolute inset-0" />

      <div className="pointer-events-none absolute top-2.5 left-3 z-10">
        <span className="inline-block rounded-md bg-[#111722]/90 border border-white/15 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-slate-200">
          3D · Arrastra para girar · Rueda para acercar
        </span>
      </div>

      <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 rounded-xl bg-[#111722]/95 border border-white/20 p-1 max-w-[96%] overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => controlsApiRef.current?.toggleAuto()}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            autoRotate
              ? 'bg-[#FFCC05] text-[#111722]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          Auto
        </button>
        <button
          type="button"
          onClick={() => controlsApiRef.current?.goTo(0, 0.04, 'front')}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            !autoRotate && activePreset === 'front'
              ? 'bg-[#FFCC05] text-[#111722]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          Frente
        </button>
        <button
          type="button"
          onClick={() => controlsApiRef.current?.goTo(Math.PI / 2, 0.04, 'side')}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            !autoRotate && activePreset === 'side'
              ? 'bg-[#FFCC05] text-[#111722]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          Perfil
        </button>
        <button
          type="button"
          onClick={() => controlsApiRef.current?.goTo(0, 0.95, 'top')}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            !autoRotate && activePreset === 'top'
              ? 'bg-[#FFCC05] text-[#111722]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          Superior
        </button>
        <button
          type="button"
          onClick={() => controlsApiRef.current?.toggleScan()}
          className={`px-2 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
            scanActive
              ? 'bg-[#4cc9ff] text-[#111722]'
              : 'text-slate-200 hover:bg-white/10'
          }`}
        >
          Escanear
        </button>
      </div>
    </div>
  );
}
