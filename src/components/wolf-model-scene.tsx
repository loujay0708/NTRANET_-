"use client";

import { useEffect, useRef, useState } from "react";
import type {
  AnimationMixer,
  Bone,
  Group,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from "three";

const modelUrl = "/models/gray_wolf_from_cotw_game.glb";

type WolfBones = {
  head: Bone[];
  spine: Bone[];
  tail: Bone[];
};

function collectWolfBones(object: Object3D, bones: WolfBones) {
  if (object.type !== "Bone") {
    return;
  }

  const bone = object as Bone;
  const name = bone.name.toLowerCase();

  if (/head|neck/.test(name)) {
    bones.head.push(bone);
  } else if (/spine|chest|body/.test(name)) {
    bones.spine.push(bone);
  } else if (/tail/.test(name)) {
    bones.tail.push(bone);
  }
}

function disposeScene(scene: Scene | null) {
  if (!scene) {
    return;
  }

  scene.traverse((object) => {
    const mesh = object as Mesh;

    if (!mesh.isMesh) {
      return;
    }

    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => material?.dispose());
  });
}

function suppressThreeTextureConsoleErrors() {
  const originalConsoleError = console.error;

  console.error = (...args) => {
    const message = args.map((arg) => String(arg)).join(" ");

    if (message.includes("THREE.GLTFLoader: Couldn't load texture")) {
      return;
    }

    originalConsoleError(...args);
  };

  return () => {
    console.error = originalConsoleError;
  };
}

export function WolfModelScene({ className = "" }: { className?: string }) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    let disposed = false;
    let animationFrame = 0;
    let resizeObserver: ResizeObserver | null = null;
    let renderer: WebGLRenderer | null = null;
    let scene: Scene | null = null;
    let camera: PerspectiveCamera | null = null;
    let mixer: AnimationMixer | null = null;
    let wolfGroup: Group | null = null;
    let restoreConsoleError: (() => void) | null = null;

    async function setupScene() {
      const canvas = canvasRef.current;
      const container = containerRef.current;

      if (!canvas || !container) {
        return;
      }

      const THREE = await import("three");
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");

      if (disposed) {
        return;
      }

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xf8fbff);
      camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
      camera.position.set(2.15, 0.95, 2.75);
      camera.lookAt(0, 0.08, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        canvas,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      const hemisphere = new THREE.HemisphereLight(0xeaf7ff, 0x222026, 2.15);
      scene.add(hemisphere);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.65);
      keyLight.position.set(3, 4, 5);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x85e4ff, 1.4);
      rimLight.position.set(-4, 2.5, -2);
      scene.add(rimLight);

      const floorShadow = new THREE.Mesh(
        new THREE.CircleGeometry(1.25, 48),
        new THREE.MeshBasicMaterial({
          color: 0x0f172a,
          opacity: 0.18,
          transparent: true,
        }),
      );
      floorShadow.rotation.x = -Math.PI / 2;
      floorShadow.position.set(0.08, -0.42, 0);
      floorShadow.scale.set(1.1, 0.36, 1);
      scene.add(floorShadow);

      const startedAt = window.performance.now();
      let previousFrameAt = startedAt;

      function resize() {
        if (!container || !renderer || !camera) {
          return;
        }

        const { width, height } = container.getBoundingClientRect();
        renderer.setSize(Math.max(1, width), Math.max(1, height), false);
        camera.aspect = Math.max(1, width) / Math.max(1, height);
        camera.updateProjectionMatrix();
      }

      resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(container);
      resize();

      function renderFrame() {
        if (disposed || !renderer || !scene || !camera) {
          return;
        }

        const now = window.performance.now();
        const delta = Math.min(0.05, (now - previousFrameAt) / 1000);
        const elapsed = (now - startedAt) / 1000;
        previousFrameAt = now;

        mixer?.update(delta);

        if (wolfGroup) {
          const breath = Math.sin(elapsed * 2.1);
          wolfGroup.rotation.y = -0.92 + Math.sin(elapsed * 0.62) * 0.08;
          wolfGroup.position.y = 0.06 + Math.sin(elapsed * 1.5) * 0.028;
          wolfGroup.scale.y = wolfGroup.scale.x * (1 + breath * 0.012);
          wolfGroup.userData.bones?.head.forEach((bone: Bone, index: number) => {
            bone.rotation.y = Math.sin(elapsed * 0.88 + index * 0.15) * 0.08;
          });
          wolfGroup.userData.bones?.spine.forEach((bone: Bone, index: number) => {
            bone.rotation.z = Math.sin(elapsed * 1.25 + index * 0.32) * 0.012;
          });
          wolfGroup.userData.bones?.tail.forEach((bone: Bone, index: number) => {
            bone.rotation.y = Math.sin(elapsed * 1.65 + index * 0.22) * 0.14;
          });
        }

        renderer.render(scene, camera);
        animationFrame = window.requestAnimationFrame(renderFrame);
      }

      renderFrame();

      const loader = new GLTFLoader();
      restoreConsoleError = suppressThreeTextureConsoleErrors();
      loader.load(
        modelUrl,
        (gltf) => {
          if (disposed || !scene) {
            return;
          }

          const root = gltf.scene;
          const bones: WolfBones = { head: [], spine: [], tail: [] };

          root.traverse((object) => {
            collectWolfBones(object, bones);

            const mesh = object as Mesh;
            if (mesh.isMesh) {
              const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              materials.forEach((material) => material?.dispose());
              mesh.material = new THREE.MeshStandardMaterial({
                color: 0x5f5d58,
                metalness: 0.02,
                roughness: 0.86,
                side: THREE.DoubleSide,
              });
              mesh.frustumCulled = false;
            }
          });

          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          root.position.set(-center.x, -center.y, -center.z);

          const maxAxis = Math.max(size.x, size.y, size.z, 1);
          wolfGroup = new THREE.Group();
          wolfGroup.scale.setScalar(2.45 / maxAxis);
          wolfGroup.position.set(0, 0.06, 0);
          wolfGroup.rotation.y = -0.92;
          wolfGroup.userData.bones = bones;
          wolfGroup.add(root);
          scene.add(wolfGroup);

          if (gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(root);
            gltf.animations.forEach((clip) => {
              mixer?.clipAction(clip).play();
            });
          }

          setStatus("ready");
        },
        undefined,
        () => {
          if (!disposed) {
            setStatus("error");
          }
        },
      );
    }

    setupScene();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      restoreConsoleError?.();
      disposeScene(scene);
      renderer?.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-testid="wolf-model-scene"
      className={`relative overflow-hidden bg-transparent ${className || "h-[220px] md:h-[250px]"}`}
    >
      <div className="pointer-events-none absolute inset-x-2 bottom-4 h-20 bg-[radial-gradient(ellipse_at_center,rgba(133,228,255,0.22),transparent_68%)]" />
      <canvas
        ref={canvasRef}
        data-testid="wolf-model-canvas"
        className="relative h-full w-full"
        aria-label="움직이는 늑대 3D 모델"
      />
      {status !== "ready" ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="border border-zinc-200 bg-white/80 px-3 py-2 text-xs font-black text-zinc-500 backdrop-blur">
            {status === "loading" ? "3D 모델 로딩" : "3D 모델을 불러오지 못했습니다"}
          </span>
        </div>
      ) : null}
    </div>
  );
}
