import { Group, type CanvasTexture } from "three";
import { buildFrame } from "./body";
import { buildBack, buildDisplay, buildGlass } from "./layers";
import { createMaterials } from "./materials";
import type { Pose } from "./pose";

export interface Rig {
  root: Group;
  pose(pose: Pose): void;
}

const radians = (degrees: number): number => (degrees * Math.PI) / 180;

/** The phone put together, and the one place that turns it. */
export function createRig(screen: CanvasTexture, face: string, sharpness: number): Rig {
  const materials = createMaterials();
  const glass = buildGlass();
  const solid = [buildDisplay(materials, screen), buildFrame(materials), buildBack(materials, face, sharpness)];
  for (const layer of solid) layer.traverse((part) => { part.castShadow = true; part.receiveShadow = true; });
  const root = new Group();
  root.add(...solid, glass.pane);
  return {
    root,
    pose: ({ tip, turn, lean, night }) => {
      root.rotation.set(radians(tip), radians(turn), radians(lean), "XYZ");
      glass.gleam.specularIntensity = 0.4 + 0.12 * night;
    },
  };
}
