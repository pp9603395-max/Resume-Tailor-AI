import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface HeroOrbSceneProps {
  theme: 'light' | 'dark';
  onContextLost?: () => void;
}

const _dummy = new THREE.Object3D();

/**
 * Mouse-reactive lightweight 3D floating geometric mesh & orbital particle sculpture.
 * Enforces software-WebGL detection, RoomEnvironment PBR reflections, zero-GC animation,
 * WebGL context-loss recovery, and clean disposal on unmount.
 */
export default function HeroOrbScene({ theme, onContextLost }: HeroOrbSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef(theme);
  const onContextLostRef = useRef(onContextLost);
  themeRef.current = theme;
  onContextLostRef.current = onContextLost;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.2, 6.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onContextLostRef.current?.();
      return;
    }

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      onContextLostRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    // Mandatory studio environment map for metallic & physical materials
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced 3-point warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xe0e7ff, 0x1e293b, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.5);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x6366f1, 1.15);
    rimLight.position.set(-5, -2, -4);
    scene.add(rimLight);

    // Composite multi-part 3D sculpture (Group of 6 distinct parts)
    const sculptureGroup = new THREE.Group();
    scene.add(sculptureGroup);

    // Part 1: Primary faceted geometric icosahedron core
    const coreGeo = new THREE.IcosahedronGeometry(1.32, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: themeRef.current === 'dark' ? 0x4f46e5 : 0x3730a3,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    sculptureGroup.add(coreMesh);

    // Part 2: Precision wireframe lattice cage
    const cageGeo = new THREE.IcosahedronGeometry(1.56, 1);
    const cageMat = new THREE.MeshStandardMaterial({
      color: themeRef.current === 'dark' ? 0x818cf8 : 0x4338ca,
      wireframe: true,
      transparent: true,
      opacity: 0.32,
      roughness: 0.55,
      metalness: 0.3,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    sculptureGroup.add(cageMesh);

    // Part 3: Brushed primary orbital ring
    const ring1Geo = new THREE.TorusGeometry(2.02, 0.032, 16, 72);
    const ring1Mat = new THREE.MeshStandardMaterial({
      color: themeRef.current === 'dark' ? 0xc7d2fe : 0x334155,
      metalness: 0.88,
      roughness: 0.25,
    });
    const ring1Mesh = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1Mesh.rotation.set(Math.PI * 0.38, Math.PI * 0.12, 0);
    sculptureGroup.add(ring1Mesh);

    // Part 4: Secondary orthogonal emerald-accented calibration ring
    const ring2Geo = new THREE.TorusGeometry(2.3, 0.02, 12, 72);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      metalness: 0.65,
      roughness: 0.35,
    });
    const ring2Mesh = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2Mesh.rotation.set(-Math.PI * 0.28, Math.PI * 0.32, Math.PI * 0.14);
    sculptureGroup.add(ring2Mesh);

    // Part 5: 3 Floating precision document-plane facets around the orb
    const facetGeo = new THREE.BoxGeometry(0.46, 0.6, 0.03);
    const facetMat = new THREE.MeshStandardMaterial({
      color: themeRef.current === 'dark' ? 0xe2e8f0 : 0xffffff,
      metalness: 0.15,
      roughness: 0.55,
    });
    const facets: THREE.Mesh[] = [];
    const facetOffsets = [
      { radius: 2.02, angle: 0.4, y: 0.5 },
      { radius: 2.15, angle: 2.5, y: -0.4 },
      { radius: 2.08, angle: 4.5, y: 0.25 },
    ];
    facetOffsets.forEach((f) => {
      const m = new THREE.Mesh(facetGeo, facetMat);
      m.position.set(Math.cos(f.angle) * f.radius, f.y, Math.sin(f.angle) * f.radius);
      sculptureGroup.add(m);
      facets.push(m);
    });

    // Part 6: Lightweight instanced orbital particle nodes (48 instances, single draw call)
    const particleCount = 48;
    const nodeGeo = new THREE.OctahedronGeometry(0.036, 0);
    const nodeMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.3,
      metalness: 0.6,
    });
    const instancedNodes = new THREE.InstancedMesh(nodeGeo, nodeMat, particleCount);
    instancedNodes.frustumCulled = false;

    const particleMeta = Array.from({ length: particleCount }, (_, i) => {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / particleCount);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const radius = 2.45 + (i % 5) * 0.14;
      const scale = 0.75 + (i % 4) * 0.18;
      return { phi, theta, radius, scale, speed: 0.12 + (i % 3) * 0.05 };
    });

    const colorA = new THREE.Color(0x6366f1);
    const colorB = new THREE.Color(0x10b981);
    const colorC = new THREE.Color(0x94a3b8);
    for (let i = 0; i < particleCount; i++) {
      instancedNodes.setColorAt(i, i % 5 === 0 ? colorB : i % 3 === 0 ? colorC : colorA);
    }
    if (instancedNodes.instanceColor) instancedNodes.instanceColor.needsUpdate = true;
    sculptureGroup.add(instancedNodes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer tracking with smooth exponential damping
    let targetPointerX = 0;
    let targetPointerY = 0;
    let currentRotX = 0;
    let currentRotY = 0;

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetPointerX = THREE.MathUtils.clamp(nx, -1, 1);
      targetPointerY = THREE.MathUtils.clamp(ny, -1, 1);
    };

    const onPointerLeave = () => {
      targetPointerX = 0;
      targetPointerY = 0;
    };

    container.addEventListener('pointermove', onPointerMove, { passive: true });
    container.addEventListener('pointerleave', onPointerLeave, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 90);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 8);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();

      // Update material colors gently if theme switches
      coreMat.color.setHex(themeRef.current === 'dark' ? 0x4f46e5 : 0x3730a3);
      ring1Mat.color.setHex(themeRef.current === 'dark' ? 0xc7d2fe : 0x334155);

      currentRotY = THREE.MathUtils.damp(currentRotY, targetPointerX * 0.42, 4.5, delta);
      currentRotX = THREE.MathUtils.damp(currentRotX, targetPointerY * 0.28, 4.5, delta);

      sculptureGroup.rotation.y = currentRotY + elapsed * 0.16;
      sculptureGroup.rotation.x = currentRotX + Math.sin(elapsed * 0.35) * 0.06;
      sculptureGroup.position.y = Math.sin(elapsed * 0.9) * 0.08;

      cageMesh.rotation.y = -elapsed * 0.11;
      ring1Mesh.rotation.z = elapsed * 0.18;
      ring2Mesh.rotation.x = -Math.PI * 0.28 + Math.sin(elapsed * 0.4) * 0.12;

      facets.forEach((mesh, idx) => {
        const meta = facetOffsets[idx];
        const a = meta.angle + elapsed * (0.24 + idx * 0.06);
        mesh.position.set(
          Math.cos(a) * meta.radius,
          meta.y + Math.sin(elapsed * 1.1 + idx) * 0.12,
          Math.sin(a) * meta.radius
        );
        mesh.lookAt(0, 0, 0);
      });

      for (let i = 0; i < particleCount; i++) {
        const p = particleMeta[i];
        const angle = p.theta + elapsed * p.speed;
        _dummy.position.set(
          p.radius * Math.sin(p.phi) * Math.cos(angle),
          p.radius * Math.cos(p.phi),
          p.radius * Math.sin(p.phi) * Math.sin(angle)
        );
        _dummy.rotation.set(elapsed * 0.5 + i, elapsed * 0.3 + i, 0);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        instancedNodes.setMatrixAt(i, _dummy.matrix);
      }
      instancedNodes.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost, false);

      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      facetGeo.dispose();
      facetMat.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={mountRef} className="h-full w-full" aria-hidden="true" />;
}
