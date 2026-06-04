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

const modelUrl = "/models/gray_wolf_from_cotw_game.glb?v=ntranet-wolf-texture-lock-2";
const textureUrl = "/models/gray_wolf_from_cotw_game_texture.png?v=ntranet-wolf-texture-lock-2";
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

function tuneWolfMaterial(
  material: unknown,
  THREE: ThreeModule,
  maxAnisotropy: number,
  wolfTexture: Texture,
) {
  const candidate = material as {
    side?: number;
    needsUpdate?: boolean;
    userData?: Record<string, unknown>;
    roughness?: number;
    metalness?: number;
    color?: {
      setRGB?: (r: number, g: number, b: number) => void;
    };
    emissiveMap?: unknown;
    emissive?: {
      setRGB?: (r: number, g: number, b: number) => void;
    };
    emissiveIntensity?: number;
    map?: {
      colorSpace?: string;
      flipY?: boolean;
      needsUpdate?: boolean;
      anisotropy?: number;
    } | Texture | null;
  } | null;

  if (!candidate) {
    return;
  }

  candidate.userData ??= {};
  if (candidate.userData.ntranetWolfTuned) {
    return;
  }

  candidate.side = THREE.DoubleSide;
  candidate.map = wolfTexture;

  if (candidate.map) {
    candidate.map.colorSpace = THREE.SRGBColorSpace;
    candidate.map.flipY = false;
    candidate.map.anisotropy = Math.min(maxAnisotropy, 8);
    candidate.map.needsUpdate = true;
  }

  candidate.color?.setRGB?.(1, 1, 0.98);

  if (candidate.map) {
    candidate.emissiveMap = candidate.map;
  }

  candidate.emissive?.setRGB?.(0.62, 0.66, 0.68);

  if (typeof candidate.emissiveIntensity === "number") {
    candidate.emissiveIntensity = 0.105;
  }

  if (typeof candidate.roughness === "number") {
    candidate.roughness = Math.min(Math.max(candidate.roughness, 0.52), 0.78);
  }

  if (typeof candidate.metalness === "number") {
    candidate.metalness = Math.min(candidate.metalness, 0.02);
  }

  candidate.needsUpdate = true;
  candidate.userData.ntranetWolfTuned = true;
}

function postureGroundOffset(mode: WolfInteractionMode) {
  if (mode === "sitting" || mode === "scratch" || mode === "speaking" || mode === "waiting") {
    return -0.17;
  }

  if (mode === "sleeping") {
    return -0.2;
  }

  return -0.07;
}

async function loadWolfModel(onProgress?: (progress: number) => void) {
  if (!cachedWolfPromise) {
    cachedWolfPromise = (async () => {
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
      const loader = new GLTFLoader();
      loader.setCrossOrigin("anonymous");
      return new Promise<{ scene: Group; animations: AnimationClip[] }>((resolve, reject) => {
        loader.load(
          modelUrl,
          (gltf) => {
            onProgress?.(100);
            resolve({
              scene: gltf.scene as Group,
              animations: gltf.animations,
            });
          },
          (event) => {
            if (!event.lengthComputable || !event.total) {
              onProgress?.(38);
              return;
            }

            onProgress?.(Math.min(96, Math.round((event.loaded / event.total) * 100)));
          },
          reject,
        );
      });
    })();
  } else {
    onProgress?.(82);
  }

  return cachedWolfPromise;
}

async function loadWolfTexture(THREE: ThreeModule, maxAnisotropy: number) {
  if (!cachedWolfTexturePromise) {
    cachedWolfTexturePromise = new Promise<Texture>((resolve, reject) => {
      const loader = new THREE.TextureLoader();
      loader.setCrossOrigin("anonymous");
      loader.load(
        textureUrl,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.flipY = false;
          texture.anisotropy = Math.min(maxAnisotropy, 8);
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
  const [loadProgress, setLoadProgress] = useState(0);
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
      camera.position.set(2.06, 0.98, 5.12);
      camera.lookAt(-0.08, -0.42, 0);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        canvas,
        powerPreference: "high-performance",
        preserveDrawingBuffer: true,
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.74;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const ambient = new THREE.AmbientLight(0xffffff, 1.45);
      scene.add(ambient);

      const hemisphere = new THREE.HemisphereLight(0xf8fbff, 0xa7b0bc, 4.35);
      scene.add(hemisphere);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.95);
      keyLight.position.set(0.05, 7.8, 0.1);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 0.1;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -3.4;
      keyLight.shadow.camera.right = 3.4;
      keyLight.shadow.camera.top = 2.8;
      keyLight.shadow.camera.bottom = -2.8;
      keyLight.shadow.bias = -0.00016;
      keyLight.shadow.normalBias = 0.018;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x85e4ff, 1.12);
      rimLight.position.set(-4.2, 2.35, -2.2);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xf7fbff, 2.85);
      fillLight.position.set(-2.25, 2.2, 4.75);
      scene.add(fillLight);

      const groundY = -1.25;
      const groundShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(6.4, 3.4),
        new THREE.ShadowMaterial({
          color: 0x101827,
          opacity: 0.18,
          transparent: true,
        }),
      );
      groundShadow.rotation.x = -Math.PI / 2;
      groundShadow.position.set(-0.12, groundY, 0.02);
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
          const mode = modeRef.current;
          const isResting = mode === "sitting" || mode === "scratch" || mode === "sleeping";
          const bob = isResting ? Math.sin(elapsed * 0.72) * 0.002 : Math.sin(elapsed * 1.8) * 0.006;
          wolfGroup.rotation.y = wolfBaseYaw + Math.sin(elapsed * 0.75) * 0.045;
          wolfGroup.position.x = Math.sin(elapsed * 1.15) * 0.018;
          wolfGroup.position.y = wolfRestY + postureGroundOffset(mode) + bob;
        }

        renderer.render(scene, camera);
        animationFrame = window.requestAnimationFrame(renderFrame);
      }

      renderFrame();

      try {
        setLoadProgress(8);
        const gltf = await loadWolfModel((progress) => {
          if (!disposed) {
            setLoadProgress(progress);
          }
        });
        const maxAnisotropy = renderer?.capabilities.getMaxAnisotropy?.() ?? 1;
        const wolfTexture = await loadWolfTexture(THREE, maxAnisotropy);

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
              materials.forEach((material) =>
                tuneWolfMaterial(material, THREE, maxAnisotropy, wolfTexture),
              );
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
          wolfRestY = groundY + (size.y * scale) / 2 - 0.02;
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
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_38%,rgba(133,228,255,0.22),rgba(255,255,255,0.72)_42%,rgba(255,255,255,0.9)_100%)]">
          <div className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 rounded-full border border-cyan-200/80" />
          <div className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 animate-spin rounded-full border border-transparent border-r-fuchsia-300/70 border-t-cyan-300/80" />
          <div className="absolute left-[18%] top-[58%] h-2 w-14 animate-pulse rounded-full bg-zinc-900/10 blur-[1px]" />
          <div className="absolute left-[35%] top-[62%] h-2 w-12 animate-pulse rounded-full bg-zinc-900/10 blur-[1px] [animation-delay:160ms]" />
          <div className="absolute left-[54%] top-[59%] h-2 w-16 animate-pulse rounded-full bg-zinc-900/10 blur-[1px] [animation-delay:320ms]" />
          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-gradient-to-r from-transparent via-cyan-300/60 to-transparent" />
          <div className="absolute inset-x-0 top-[calc(50%+28px)] h-px bg-gradient-to-r from-transparent via-fuchsia-300/50 to-transparent" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.55),transparent)] opacity-60 [animation:loadSweep_1.8s_ease-in-out_infinite]" />
          <div className="absolute left-1/2 top-1/2 w-[min(78%,300px)] -translate-x-1/2 -translate-y-1/2 border border-white/70 bg-white/72 px-4 py-3 shadow-[0_18px_60px_rgba(15,23,42,0.12)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.26em] text-cyan-700">
                  NCS Wolf
                </p>
                <p className="mt-1 text-sm font-black text-zinc-950">
                  {status === "loading" ? "원본 3D 텍스처 불러오는 중" : "3D 모델을 불러오지 못했습니다"}
                </p>
              </div>
              <span className="text-lg font-black tabular-nums text-zinc-950">
                {status === "loading" ? `${Math.max(3, loadProgress)}%` : "!"}
              </span>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden bg-zinc-950/10">
              <div
                className="h-full bg-[linear-gradient(90deg,#85E4FF,#D6589F)] transition-[width] duration-300"
                style={{ width: `${status === "loading" ? Math.max(3, loadProgress) : 100}%` }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
