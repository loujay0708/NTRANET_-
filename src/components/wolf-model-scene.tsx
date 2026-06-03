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
const wolfBaseYaw = -0.5;

type WolfBones = {
  head: Bone[];
  spine: Bone[];
  tail: Bone[];
};

type ThreeModule = typeof import("three");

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

function tuneWolfMaterial(material: unknown, THREE: ThreeModule) {
  const candidate = material as {
    side?: number;
    needsUpdate?: boolean;
    roughness?: number;
    map?: {
      colorSpace?: string;
      needsUpdate?: boolean;
    } | null;
  } | null;

  if (!candidate) {
    return;
  }

  candidate.side = THREE.DoubleSide;

  if (candidate.map) {
    candidate.map.colorSpace = THREE.SRGBColorSpace;
    candidate.map.needsUpdate = true;
  }

  if (typeof candidate.roughness === "number") {
    candidate.roughness = Math.max(candidate.roughness, 0.74);
  }

  candidate.needsUpdate = true;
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
      camera = new THREE.PerspectiveCamera(25, 1, 0.1, 100);
      camera.position.set(1.55, 0.72, 3.35);
      camera.lookAt(-0.05, 0.0, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: false,
        antialias: true,
        canvas,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const hemisphere = new THREE.HemisphereLight(0xeaf7ff, 0x222026, 2.15);
      scene.add(hemisphere);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.65);
      keyLight.position.set(3, 4, 5);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.1;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2.4;
      keyLight.shadow.camera.right = 2.4;
      keyLight.shadow.camera.top = 2;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.00035;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x85e4ff, 1.4);
      rimLight.position.set(-4, 2.5, -2);
      scene.add(rimLight);

      const groundShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.2),
        new THREE.ShadowMaterial({
          color: 0x101827,
          opacity: 0.24,
          transparent: true,
        }),
      );
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.position.set(0, -0.66, 0);
      groundShadow.receiveShadow = true;
      scene.add(groundShadow);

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
          wolfGroup.rotation.y = wolfBaseYaw + Math.sin(elapsed * 0.75) * 0.045;
          wolfGroup.position.x = Math.sin(elapsed * 1.15) * 0.018;
          wolfGroup.position.y = -0.08 + Math.sin(elapsed * 1.8) * 0.02;
        }

        renderer.render(scene, camera);
        animationFrame = window.requestAnimationFrame(renderFrame);
      }

      renderFrame();

      const loader = new GLTFLoader();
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
              materials.forEach((material) => tuneWolfMaterial(material, THREE));
              mesh.castShadow = true;
              mesh.receiveShadow = false;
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
          wolfGroup.scale.setScalar(1.72 / maxAxis);
          wolfGroup.position.set(0, -0.08, 0);
          wolfGroup.rotation.y = wolfBaseYaw;
          wolfGroup.userData.bones = bones;
          wolfGroup.add(root);
          scene.add(wolfGroup);

          const targetClip =
            gltf.animations.find((clip) => {
              const normalized = clip.name.toLowerCase().trim();
              const motionName = normalized.split("|").pop()?.trim();

              return motionName === "walk fwd";
            }) ??
            gltf.animations.find((clip) =>
              clip.name.toLowerCase().trim() === "gray.wolf|walk fwd",
            ) ??
            gltf.animations.find((clip) =>
              /^gray\.wolf\|walk fwd\b/.test(clip.name.toLowerCase().trim()),
            ) ??
            gltf.animations[0];

          if (targetClip) {
            mixer = new THREE.AnimationMixer(root);
            mixer
              .clipAction(targetClip)
              .setLoop(THREE.LoopRepeat, Infinity)
              .setEffectiveTimeScale(0.82)
              .setEffectiveWeight(1)
              .play();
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
