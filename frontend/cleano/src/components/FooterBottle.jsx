// ============================================================
// src/components/FooterBottle.jsx
// Flacon 3D intégré dans le footer (three.js) : il tourne sur place,
// remplit le conteneur parent et se met en pause hors de l'écran.
// Le fichier GLB est seulement lu, jamais modifié.
// ============================================================
import { useEffect, useRef } from "react";

const SETTINGS = {
  frontAngle: Math.PI, // angle (rad) où l'étiquette est face à l'écran
  spinSeconds: 16,     // durée d'un tour complet (plus grand = plus lent)
  floatHeight: 0.05,   // amplitude du flottement
  floatSeconds: 4.5,   // durée d'une montée + descente
};

const FooterBottle = ({ src = "/models/scene.glb" }) => {
  const boxRef = useRef(null);

  useEffect(() => {
    const box = boxRef.current;
    let disposed = false;
    let cleanup = () => {};
    let started = false;

    const start = async () => {
      const [THREE, { GLTFLoader }, { RoomEnvironment }] = await Promise.all([
        import("three"),
        import("three/examples/jsm/loaders/GLTFLoader.js"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
      ]);
      const gltf = await new GLTFLoader().loadAsync(src);
      if (disposed) return;

      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      renderer.toneMapping = THREE.NoToneMapping; // couleurs de la marque non altérées
      Object.assign(renderer.domElement.style, { width: "100%", height: "100%", display: "block" });
      box.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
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

      // Centrage + mise à l'échelle uniforme (proportions conservées)
      const model = gltf.scene;
      model.updateMatrixWorld(true);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const fit = 2 / size.y;
      model.scale.setScalar(fit);
      model.position.copy(center).multiplyScalar(-fit);
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      model.traverse((o) => {
        if (o.isMesh && o.material?.map) o.material.map.anisotropy = Math.min(8, maxAniso);
      });
      const rig = new THREE.Group();
      rig.add(model);
      scene.add(rig);

      // Taille = celle du conteneur (responsive)
      const resize = () => {
        const w = box.clientWidth || 1;
        const h = box.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        // Garde le flacon entier même dans un conteneur étroit
        camera.position.z = camera.aspect < 0.62 ? 4.75 * (0.62 / camera.aspect) : 4.75;
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(resize);
      ro.observe(box);

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let visible = true;
      const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
      io.observe(box);

      let elapsed = 0;
      let last = performance.now();
      const frame = (now) => {
        const dt = Math.min((now - last) / 1000, 0.1);
        last = now;
        if (!visible) return; // pas de rendu quand le footer n'est pas à l'écran
        elapsed += dt;
        const t = reduced ? 0 : elapsed;
        const wave = (t / SETTINGS.floatSeconds) * Math.PI * 2;
        rig.position.y = Math.sin(wave) * SETTINGS.floatHeight;
        rig.rotation.y = SETTINGS.frontAngle + (t / SETTINGS.spinSeconds) * Math.PI * 2;
        rig.rotation.z = reduced ? 0 : Math.sin(wave * 0.5) * 0.04;
        renderer.render(scene, camera);
      };
      renderer.setAnimationLoop(frame);

      cleanup = () => {
        renderer.setAnimationLoop(null);
        ro.disconnect();
        io.disconnect();
        model.traverse((o) => {
          if (!o.isMesh) return;
          o.geometry.dispose();
          o.material.map?.dispose();
          o.material.dispose();
        });
        envMap.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      };
    };

    // Chargement différé : seulement quand le footer approche de l'écran
    const trigger = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !started) {
          started = true;
          trigger.disconnect();
          start().catch((err) => console.warn("FooterBottle :", err));
        }
      },
      { rootMargin: "300px" }
    );
    trigger.observe(box);

    return () => { disposed = true; trigger.disconnect(); cleanup(); };
  }, [src]);

  return <div ref={boxRef} aria-hidden="true" style={{ width: "100%", height: "100%", pointerEvents: "none" }} />;
};

export default FooterBottle;
