import { CanvasTexture, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer, type Mesh } from "three";
import { PHONE } from "./body";
import { createLiveScreen, type LiveScreen } from "./live-screen";
import type { Pose } from "./pose";
import { createRig, type Rig } from "./rig";
import { createShade, type Shade } from "./shade";
import { createStudio, type Studio } from "./studio";
import type { Place } from "./track";

const VIEW_ANGLE = 24;
const DISTANCE = 60;
/** How many centimetres of the scene the window's height shows. */
const TALL = 2 * DISTANCE * Math.tan((VIEW_ANGLE * Math.PI) / 360);
/** A place narrower than this share of its height holds a smaller phone. */
const NARROWEST = 0.62;

/** Everything one picture needs. */
export interface StageFrame {
  pose: Pose;
  place: Place;
  seconds: number;
  /** How far a hand or a pointer has turned it, in degrees: aside, and up. */
  nudge: readonly [number, number];
  /** Which stopped sentence its screen shows. */
  stopped: number;
}

export interface Stage {
  show(frame: StageFrame): void;
  /** Fits the picture to the window. A lower `sharpness` draws fewer pixels. */
  fit(width: number, height: number, sharpness: number): void;
  dispose(): void;
}

interface Parts {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: PerspectiveCamera;
  studio: Studio;
  rig: Rig;
  shade: Shade;
  screen: LiveScreen;
}

/** Sets up the phone, its lights and its screen on `canvas`. Throws where there is no WebGL. */
export function createStage(canvas: HTMLCanvasElement, face: string): Stage {
  const parts = assemble(canvas, face);
  const { renderer, camera } = parts;
  let size = { width: 1, height: 1 };
  let isClear = false;
  return {
    show: (frame) => {
      // An empty picture stays right until the phone comes back into the window.
      const isSeen = isInside(frame, size.height);
      if (isSeen || !isClear) show(parts, frame, size, isSeen);
      isClear = !isSeen;
    },
    fit: (width, height, sharpness) => {
      size = { width, height };
      isClear = false;
      renderer.setPixelRatio(sharpness);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    },
    dispose: () => {
      dispose(parts);
      // A browser holds only a few of these. A canvas still on the page may be drawn on again.
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}

function assemble(canvas: HTMLCanvasElement, face: string): Parts {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const sharpness = Math.min(renderer.capabilities.getMaxAnisotropy(), 12);
  const scene = new Scene();
  const studio = createStudio(renderer, scene);
  const screen = createLiveScreen(face, sharpness);
  const rig = createRig(screen.texture, face, sharpness);
  const shade = createShade();
  scene.add(studio.lights, rig.root, shade.mesh);
  const camera = new PerspectiveCamera(VIEW_ANGLE, 1, 5, 160);
  camera.position.z = DISTANCE;
  return { renderer, scene, camera, studio, rig, shade, screen };
}

const tallOf = ({ pose, place }: StageFrame) => Math.min(place.height, place.width / NARROWEST) * pose.size;

/** Whether any of the phone or its shadow is in the window. */
function isInside(frame: StageFrame, windowHeight: number): boolean {
  const tall = tallOf(frame);
  return frame.place.y + tall > 0 && frame.place.y - tall < windowHeight;
}

function show({ renderer, scene, camera, studio, rig, shade, screen }: Parts, frame: StageFrame, size: { width: number; height: number }, isSeen: boolean): void {
  const { pose, place, seconds, nudge, stopped } = frame;
  rig.root.visible = isSeen;
  shade.mesh.visible = isSeen;
  if (isSeen) {
    const perPixel = TALL / size.height;
    screen.show(pose.screen, seconds, stopped);
    rig.pose({ ...pose, turn: pose.turn + nudge[0], tip: pose.tip + nudge[1] });
    rig.root.scale.setScalar((tallOf(frame) * perPixel) / PHONE.height);
    rig.root.position.set((place.x - size.width / 2) * perPixel, (size.height / 2 - place.y) * perPixel, 0);
    shade.follow(rig, pose);
    studio.set(pose.night);
  }
  renderer.render(scene, camera);
}

/** Gives back everything the graphics card holds. */
function dispose({ scene, studio, renderer }: Parts): void {
  scene.traverse((part) => {
    const mesh = part as Partial<Mesh>;
    mesh.geometry?.dispose();
    for (const material of [mesh.material ?? []].flat()) {
      for (const value of Object.values(material)) if (value instanceof CanvasTexture) value.dispose();
      material.dispose();
    }
  });
  studio.dispose();
  renderer.dispose();
}
