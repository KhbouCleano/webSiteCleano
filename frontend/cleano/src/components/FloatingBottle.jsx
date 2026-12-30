// ============================================================
// src/components/FloatingBottle.jsx
// Flacon 3D flottant, synchronisé au scroll (three.js)
// Le fichier GLB est seulement lu, jamais modifié.
// ============================================================
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

// ── Réglages ──────────────────────────────────────────────────
const SETTINGS = {
  frontAngle: Math.PI,    // angle (rad) où l'étiquette est face à l'écran
  spinSeconds: 22,        // durée d'un tour complet (plus grand = plus lent)
  floatHeight: 0.06,      // amplitude du flottement
  floatSeconds: 4.5,      // durée d'une montée + descente
  scrollTurns: 1,         // tours ajoutés par le scroll
  scrollDistance: 1.8,    // trajet complet, en hauteurs d'écran
  zIndex: 40,             // à garder sous le z-index de votre navbar
  desktop: { height: 0.72, startX: 0.78, startY: 0.53, endScale: 0.42 },
  // Mobile : flacon à droite, dans la zone des vagues, au-dessus du titre « Nos Produits »
  mobile:  { height: 0.30, startX: 0.76, startY: 0.27, endScale: 0.3 },
};
const ASPECT = 0.62; // largeur / hauteur de la zone 3D

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (t) => t * t * (3 - 2 * t);

// size : multiplicateur de taille (1 = taille d'origine, 1.3 = 30 % plus grand)
const FloatingBottle = ({ src = "/models/Product.glb", size: sizeMul = 1 }) => {
  const boxRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    let disposed = false;
    let cleanup = () => {};

    const start = async () => {
      // Chargement différé : three.js ne ralentit pas le premier affichage
      const [THREE, { GLTFLoader }, { RoomEnvironment }, utils] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        import("three/examples/jsm/utils/BufferGeometryUtils.js"),
      ]);
      const gltf = await new GLTFLoader().loadAsync(src);
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.toneMapping = THREE.NoToneMapping; // couleurs de la marque non altérées
      Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
      box.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(28, ASPECT, 0.1, 50);
      camera.position.set(0, 0, 4.75);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const room = new RoomEnvironment();
      const envMap = pmrem.fromScene(room, 0.04).texture;
      scene.environment = envMap;
      scene.environmentIntensity = 0.45;
      room.dispose();
      pmrem.dispose();
      const key = new THREE.DirectionalLight(0xffffff, 0.6);
      key.position.set(2, 3, 4);
      scene.add(key);

      // Regroupe les ~70 pièces par matériau (en mémoire) : 4 appels de dessin
      gltf.scene.updateMatrixWorld(true);
      const groups = new Map();
      const model = new THREE.Group();
      const sources = [];
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        sources.push(o.geometry);
        const g = o.geometry.clone();
        Object.keys(g.attributes).forEach((name) => {
          const a = g.attributes[name];
          if (a.isInterleavedBufferAttribute) g.setAttribute(name, utils.deinterleaveAttribute(a));
        });
        g.applyMatrix4(o.matrixWorld);
        // Pièce en miroir : on rétablit le sens des triangles
        if (o.matrixWorld.determinant() < 0 && g.index) {
          const idx = g.index.array;
          for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
        }
        if (!groups.has(o.material)) groups.set(o.material, []);
        groups.get(o.material).push(g);
      });
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      groups.forEach((geometries, material) => {
        if (material.map) material.map.anisotropy = Math.min(8, maxAniso); // étiquette nette
        const merged = utils.mergeGeometries(geometries);
        if (merged) {
          model.add(new THREE.Mesh(merged, material));
          geometries.forEach((g) => g.dispose());
        } else {
          geometries.forEach((g) => model.add(new THREE.Mesh(g, material)));
        }
      });
      sources.forEach((g) => g.dispose());

      // Centrage + mise à l'échelle uniforme (proportions conservées)
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const fit = 2 / size.y;
      model.scale.setScalar(fit);
      model.position.copy(center).multiplyScalar(-fit);
      const rig = new THREE.Group();
      rig.add(model);
      scene.add(rig);

      let vw, vh, w, h, cfg;
      const resize = () => {
        vw = document.documentElement.clientWidth;
        vh = window.innerHeight;
        cfg = vw < 640 ? SETTINGS.mobile : SETTINGS.desktop;
        // Hauteur voulue, mais limitée en largeur pour que le flacon ne déborde jamais
        // de l'écran : 45 % de la largeur sur téléphone, 55 % sur tablette / ordinateur.
        const isMobile = vw < 640;
        const maxW = vw * (isMobile ? 0.45 : 0.55);
        const mul = isMobile ? 1 : sizeMul; // le multiplicateur `size` ne concerne que tablette / ordinateur
        h = Math.round(Math.min(vh * cfg.height * mul, maxW / ASPECT));
        w = Math.round(h * ASPECT);
        box.style.width = `${w}px`;
        box.style.height = `${h}px`;
        renderer.setSize(w, h, false);
      };
      resize();
      window.addEventListener("resize", resize, { passive: true });

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let scroll = clamp01(window.scrollY / (vh * SETTINGS.scrollDistance));
      let elapsed = 0;
      let last = performance.now();

      const frame = (now) => {
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        elapsed += dt;

        const target = clamp01(window.scrollY / (vh * SETTINGS.scrollDistance));
        scroll += (target - scroll) * (1 - Math.exp(-dt * 7)); // inertie douce
        const p = smooth(scroll);
        const intro = reduced ? 1 : easeOut(clamp01(elapsed / 1.8));
        const t = reduced ? 0 : elapsed;
        const wave = (t / SETTINGS.floatSeconds) * Math.PI * 2;

        // Flottement + rotation 3D
        rig.position.y = Math.sin(wave) * SETTINGS.floatHeight;
        rig.rotation.y =
          SETTINGS.frontAngle +
          (t / SETTINGS.spinSeconds) * Math.PI * 2 +
          p * Math.PI * 2 * SETTINGS.scrollTurns -
          (1 - intro) * Math.PI * 1.25;
        rig.rotation.z = reduced ? 0 : Math.sin(wave * 0.5) * 0.05;
        rig.rotation.x = reduced ? 0 : Math.cos(wave * 0.7) * 0.035;
        rig.scale.setScalar(lerp(0.75, 1, intro));

        // Trajet à l'écran : de la Hero vers le coin inférieur droit
        const scale = lerp(1, cfg.endScale, p);
        const startXpx = Math.min(vw * cfg.startX, vw - w / 2 - 8); // reste dans l'écran
        const x = lerp(startXpx, vw - (w * cfg.endScale) / 2 - 8, p);
        const y = lerp(vh * cfg.startY, vh - (h * cfg.endScale) / 2 - 8, p) + (1 - intro) * 90;
        box.style.transform = `translate3d(${x - w / 2}px, ${y - h / 2}px, 0) scale(${scale})`;
        box.style.opacity = intro;

        renderer.render(scene, camera);
      };
      renderer.setAnimationLoop(frame); // mis en pause par le navigateur si l'onglet est caché

      cleanup = () => {
        renderer.setAnimationLoop(null);
        window.removeEventListener("resize", resize);
        model.traverse((o) => o.isMesh && o.geometry.dispose());
        groups.forEach((_, m) => { m.map?.dispose(); m.dispose(); });
        envMap.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    };

    // Si WebGL ou le fichier échoue, le reste de la page fonctionne normalement
    start().catch((err) => console.warn("FloatingBottle :", err));

    return () => { disposed = true; cleanup(); };
  }, [src, sizeMul]);

  // Portail vers <body> : "position: fixed" reste fiable même sous une transition de page
  return createPortal(
    <div
      ref={boxRef}
      aria-hidden="true"
      style={{
        position: "fixed", top: 0, left: 0, opacity: 0,
        pointerEvents: "none", zIndex: SETTINGS.zIndex, willChange: "transform",
      }}
    />,
    document.body
  );
};

export default FloatingBottle;