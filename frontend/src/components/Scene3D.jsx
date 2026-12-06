import { useEffect, useRef } from 'react';
import * as THREE from 'three';

// Interactive iridescent knot + floating shards. Pauses off-screen / hidden tab, respects reduced motion.
export default function Scene3D({ className = '' }) {
  const host = useRef(null);

  useEffect(() => {
    const el = host.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0, 8.6);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x6b4bff, 0.9));
    const l1 = new THREE.PointLight(0x7c5cff, 90, 20); l1.position.set(-3, 2, 3);
    const l2 = new THREE.PointLight(0xff4fa3, 80, 20); l2.position.set(3.5, -1.5, 3);
    const l3 = new THREE.PointLight(0xffb347, 60, 20); l3.position.set(0, 3.5, -1);
    scene.add(l1, l2, l3);

    const group = new THREE.Group(); group.position.y = 0.9; scene.add(group);
    const knotGeo = new THREE.TorusKnotGeometry(1.05, 0.36, 240, 36, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 1, iridescenceIOR: 1.7, iridescenceThicknessRange: [200, 600] });
    const knot = new THREE.Mesh(knotGeo, knotMat); group.add(knot);

    const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
    const shardMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, iridescence: 1, clearcoat: 1 });
    const shards = [];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(shardGeo, shardMat);
      const a = Math.random() * Math.PI * 2, r = 2.1 + Math.random() * 1.3;
      m.userData = { a, r, y: (Math.random() - 0.5) * 3, s: 0.5 + Math.random() * 1.3, sp: 0.1 + Math.random() * 0.25 };
      m.scale.setScalar(m.userData.s); shards.push(m); group.add(m);
    }

    const size = () => {
      const w = el.clientWidth || 400, h = el.clientHeight || 400;
      renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    size();
    const ro = new ResizeObserver(size); ro.observe(el);

    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onMove);

    let raf = 0, visible = true, t0 = performance.now();
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; }, { threshold: 0.01 });
    io.observe(el);

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      const t = (now - t0) / 1000;
      knot.rotation.x = t * 0.25; knot.rotation.y = t * 0.35;
      group.rotation.y += (pointer.x * 0.6 - group.rotation.y) * 0.05;
      group.rotation.x += (pointer.y * 0.35 - group.rotation.x) * 0.05;
      shards.forEach((m) => {
        const u = m.userData, a = u.a + t * u.sp;
        m.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * u.sp * 3 + u.a) * 0.25, Math.sin(a) * u.r * 0.6);
        m.rotation.x = t * u.sp * 2; m.rotation.y = t * u.sp * 3;
      });
      renderer.render(scene, camera);
    };
    if (reduce) { knot.rotation.set(0.5, 0.8, 0); renderer.render(scene, camera); } else raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      window.removeEventListener('pointermove', onMove);
      knotGeo.dispose(); knotMat.dispose(); shardGeo.dispose(); shardMat.dispose(); renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={host} className={className} aria-hidden="true" />;
}
