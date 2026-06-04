"use client";

import { useEffect, useRef, useState } from "react";
import type {
  AnimationAction,
  AnimationClip,
  AnimationMixer,
  Bone,
  Group,
  Mesh,
  Object3D,
  PerspectiveCamera,
  Scene,
  Texture,
  WebGLRenderer,
} from "three";

const modelUrl = "/models/gray_wolf_from_cotw_game.glb?v=ntranet-wolf-original-texture-7";
const originalTextureUrl = "/models/gray_wolf_from_cotw_game_texture.png?v=ntranet-wolf-original-texture-1";
const wolfBaseYaw = -0.62;
let cachedWolfPromise: Promise<{ scene: Group; animations: AnimationClip[] }> | null = null;
let cachedWolfTexturePromise: Promise<Texture> | null = null;

export type WolfInteractionMode =
  | "walking"
  | "sitting"
  | "scratch"
  | "sleeping"
  | "typing"
  | "waiting"
  | "speaking";

type WolfBones = {
  head: Bone[];
  spine: Bone[];
  tail: Bone[];
};

type ThreeModule = typeof import("three");

type WolfModelSceneProps = {
  className?: string;
  interactionMode?: WolfInteractionMode;
  onInteract?: () => void;
  interactionLabel?: string;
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

function tuneWolfMaterial(material: unknown, THREE: ThreeModule, originalTexture: Texture) {
  const candidate = material as {
    side?: number;
    needsUpdate?: boolean;
    roughness?: number;
    metalness?: number;
    userData?: Record<string, unknown>;
    color?: {
      r: number;
      g: number;
      b: number;
    };
    emissive?: {
      r: number;
      g: number;
      b: number;
    };
    emissiveIntensity?: number;
    map?: Texture | {
      colorSpace?: string;
      flipY?: boolean;
      needsUpdate?: boolean;
    } | null;
  } | null;

  if (!candidate) {
    return;
  }

  candidate.userData ??= {};
  if (candidate.userData.ntranetWolfTuned) {
    return;
  }

  candidate.side = THREE.DoubleSide;
  candidate.map = originalTexture;

  if (candidate.map) {
    candidate.map.colorSpace = THREE.SRGBColorSpace;
    candidate.map.flipY = false;
    candidate.map.needsUpdate = true;
  }

  if (candidate.color) {
    candidate.color.r = 1.18;
    candidate.color.g = 1.16;
    candidate.color.b = 1.12;
  }

  if (typeof candidate.roughness === "number") {
    candidate.roughness = Math.min(Math.max(candidate.roughness, 0.5), 0.72);
  }

  if (typeof candidate.metalness === "number") {
    candidate.metalness = Math.min(candidate.metalness, 0.05);
  }

  if (candidate.emissive) {
    candidate.emissive.r = 0;
    candidate.emissive.g = 0;
    candidate.emissive.b = 0;
  }

  if (typeof candidate.emissiveIntensity === "number") {
    candidate.emissiveIntensity = 0;
  }

  candidate.needsUpdate = true;
  candidate.userData.ntranetWolfTuned = true;
}

async function loadWolfModel() {
  if (!cachedWolfPromise) {
    cachedWolfPromise = (async () => {
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const loader = new GLTFLoader();
      loader.setCrossOrigin("anonymous");
      const gltf = await loader.loadAsync(modelUrl);

      return {
        scene: gltf.scene as Group,
        animations: gltf.animations,
      };
    })();
  }

  return cachedWolfPromise;
}

async function loadOriginalWolfTexture(THREE: ThreeModule) {
  if (!cachedWolfTexturePromise) {
    cachedWolfTexturePromise = new Promise((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      loader.load(
        originalTextureUrl,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          texture.needsUpdate = true;
          resolve(texture);
        },
        undefined,
        reject,
      );
    });
  }

  return cachedWolfTexturePromise;
}

function normalizedClipName(clip: AnimationClip) {
  return clip.name.toLowerCase().trim().split("|").pop()?.trim() ?? clip.name.toLowerCase();
}

function findClip(clips: AnimationClip[], names: string[]) {
  return (
    clips.find((clip) => names.some((name) => normalizedClipName(clip) === name)) ??
    clips.find((clip) =>
      names.some((name) => normalizedClipName(clip).startsWith(name)),
    ) ??
    clips[0]
  );
}

export function WolfModelScene({
  className = "",
  interactionMode = "walking",
  onInteract,
  interactionLabel = "NCS Wolf Assistant 열기",
}: WolfModelSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const actionsRef = useRef<Record<string, AnimationAction>>({});
  const currentActionRef = useRef<AnimationAction | null>(null);
  const modeRef = useRef(interactionMode);
  const speakToggleRef = useRef(false);

  useEffect(() => {
    modeRef.current = interactionMode;
  }, [interactionMode]);

  useEffect(() => {
    if (status !== "ready") {
      return;
    }

    let interval = 0;

    function playMode(mode: WolfInteractionMode) {
      const actions = actionsRef.current;
      const nextAction =
        mode === "speaking"
          ? actions[speakToggleRef.current ? "call" : "bark"]
          : mode === "sitting"
            ? actions.sit
            : mode === "scratch"
              ? actions.scratch
              : mode === "sleeping"
                ? actions.sleep
                : mode === "typing"
                  ? actions.walk
                  : mode === "waiting"
                    ? actions.wait
                    : actions.walk;

      speakToggleRef.current = !speakToggleRef.current;

      if (!nextAction || currentActionRef.current === nextAction) {
        return;
      }

      nextAction.reset().setEffectiveTimeScale(mode === "speaking" ? 0.92 : 0.82).setEffectiveWeight(1).play();
      currentActionRef.current?.crossFadeTo(nextAction, 0.42, false);
      currentActionRef.current = nextAction;
    }

    playMode(interactionMode);

    if (interactionMode === "speaking") {
      interval = window.setInterval(() => playMode("speaking"), 2300);
    }

    return () => {
      if (interval) {
        window.clearInterval(interval);
      }
    };
  }, [interactionMode, status]);

  useEffect(() => {
    let disposed = false;
    let animationFrame = 0;
    let resizeObserver: ResizeObserver | null = null;
    let renderer: WebGLRenderer | null = null;
    let scene: Scene | null = null;
    let camera: PerspectiveCamera | null = null;
    let mixer: AnimationMixer | null = null;
    let wolfGroup: Group | null = null;
    let wolfRestY = 0.22;

    async function setupScene() {
      const canvas = canvasRef.current;
      const container = containerRef.current;

      if (!canvas || !container) {
        return;
      }

      const THREE = await import("three");
      const { clone } = await import("three/examples/jsm/utils/SkeletonUtils.js");

      if (disposed) {
        return;
      }

      scene = new THREE.Scene();
      scene.background = null;
      camera = new THREE.PerspectiveCamera(23, 1, 0.1, 100);
      camera.position.set(2.12, 0.98, 5.12);
      camera.lookAt(-0.08, -0.38, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        canvas,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.42;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;

      const ambient = new THREE.AmbientLight(0xffffff, 0.95);
      scene.add(ambient);

      const hemisphere = new THREE.HemisphereLight(0xf8fbff, 0x67616a, 3.35);
      scene.add(hemisphere);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.85);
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

      const rimLight = new THREE.DirectionalLight(0x85e4ff, 1.15);
      rimLight.position.set(-4, 2.5, -2);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xfff6ee, 1.45);
      fillLight.position.set(-2.5, 1.5, 3);
      scene.add(fillLight);

      const groundY = -1.25;
      const groundShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(4.2, 2.2),
        new THREE.ShadowMaterial({
          color: 0x101827,
          opacity: 0.1,
          transparent: true,
        }),
      );
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.position.set(-0.1, groundY, 0);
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
          wolfGroup.position.y = wolfRestY + Math.sin(elapsed * 1.8) * 0.006;
        }

        renderer.render(scene, camera);
        animationFrame = window.requestAnimationFrame(renderFrame);
      }

      renderFrame();

      try {
        const [gltf, originalTexture] = await Promise.all([
          loadWolfModel(),
          loadOriginalWolfTexture(THREE),
        ]);
        if (renderer?.capabilities.getMaxAnisotropy) {
          originalTexture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
          originalTexture.needsUpdate = true;
        }

        if (disposed || !scene) {
          return;
        }

          const root = clone(gltf.scene) as Group;
          const bones: WolfBones = { head: [], spine: [], tail: [] };

          root.traverse((object) => {
            collectWolfBones(object, bones);

            const mesh = object as Mesh;
            if (mesh.isMesh) {
              mesh.geometry = mesh.geometry.clone();
              mesh.material = Array.isArray(mesh.material)
                ? mesh.material.map((material) => material.clone())
                : mesh.material.clone();
              const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              materials.forEach((material) => tuneWolfMaterial(material, THREE, originalTexture));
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
          const scale = 1.82 / maxAxis;
          wolfRestY = groundY + (size.y * scale) / 2 + 0.036;
          wolfGroup = new THREE.Group();
          wolfGroup.scale.setScalar(scale);
          wolfGroup.position.set(0, wolfRestY, 0);
          wolfGroup.rotation.y = wolfBaseYaw;
          wolfGroup.userData.bones = bones;
          wolfGroup.add(root);
          scene.add(wolfGroup);

          const clips = gltf.animations;
          const clipMap = {
            walk: findClip(clips, ["walk fwd"]),
            sit: findClip(clips, ["idle sit pose"]),
            scratch: findClip(clips, ["idle sit pose scratch", "idle rest pose scratch"]),
            sleep: findClip(clips, ["idle sleep pose", "idle sleep pose 2"]),
            wait: findClip(clips, ["idle patience", "idle pose"]),
            bark: findClip(clips, ["idle bark"]),
            call: findClip(clips, ["idle call"]),
          };

          if (clips.length) {
            mixer = new THREE.AnimationMixer(root);
            actionsRef.current = Object.fromEntries(
              Object.entries(clipMap).map(([key, clip]) => [
                key,
                mixer!.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity),
              ]),
            );
            const initial = actionsRef.current[
              modeRef.current === "sitting" ? "sit" : modeRef.current === "sleeping" ? "sleep" : "walk"
            ];
            initial?.reset().setEffectiveTimeScale(0.82).setEffectiveWeight(1).play();
            currentActionRef.current = initial ?? null;
          }

          setStatus("ready");
      } catch {
        if (!disposed) {
          setStatus("error");
        }
      }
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
      data-status={status}
      role={onInteract ? "button" : undefined}
      aria-label={onInteract ? interactionLabel : undefined}
      tabIndex={onInteract ? 0 : undefined}
      title={onInteract ? interactionLabel : undefined}
      onClick={onInteract}
      onKeyDown={(event) => {
        if (!onInteract) {
          return;
        }

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onInteract();
        }
      }}
      className={`relative overflow-hidden bg-transparent outline-none transition focus-visible:ring-2 focus-visible:ring-cyan-300 ${
        onInteract ? "cursor-pointer" : ""
      } ${className || "h-[260px] md:h-[300px]"}`}
    >
      <canvas
        ref={canvasRef}
        data-testid="wolf-model-canvas"
        className="relative h-full w-full brightness-[1.04] contrast-[1.02] saturate-[1.05]"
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
