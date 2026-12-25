import {
  CircleGeometry, ConstantAlphaFactor, CustomBlending, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  OneFactor, OneMinusConstantAlphaFactor, TorusGeometry, type CanvasTexture,
} from "three";
import { ACTIVE, GLASS, geometryOf, slab } from "./body";
import { picture, screenMaterial, type Materials } from "./materials";
import { cap, emptySolid, roundedOutline } from "./shape";

/** The glass over the screen. It adds its reflections to what is under it and hides nothing. */
export function buildGlass(): { pane: Mesh; gleam: MeshPhysicalMaterial } {
  const face = emptySolid();
  cap(face, roundedOutline(GLASS.width, GLASS.height, GLASS.corner), 0.03, 0.4055, true);
  const gleam = new MeshPhysicalMaterial({
    color: "#000000", roughness: 0.05, specularIntensity: 0.3, transparent: true, depthWrite: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
    // The page behind the picture must not turn black under a reflection.
    // Its cover grows a little too: Safari shows light without any cover as pink.
    blendSrcAlpha: ConstantAlphaFactor, blendDstAlpha: OneMinusConstantAlphaFactor, blendAlpha: 0.1,
  });
  return { pane: new Mesh(geometryOf(face), gleam), gleam };
}

/** The display: a black panel, the lit picture on it, and the pill for its camera. */
export function buildDisplay(materials: Materials, screen: CanvasTexture): Group {
  const display = new Group();
  const panel = slab(GLASS, 0.08, 0.012, materials.gloss);
  panel.position.z = 0.29;
  const lit = emptySolid();
  cap(lit, roundedOutline(ACTIVE.width, ACTIVE.height, ACTIVE.corner), 0, 0.332, true);
  const pill = slab({ width: 1.9, height: 0.56, corner: 0.275 }, 0.004, 0.001, new MeshBasicMaterial({ color: "#000000" }));
  pill.position.set(0, ACTIVE.height / 2 - 0.5, 0.336);
  const lens = new Mesh(new CircleGeometry(0.12, 28), new MeshBasicMaterial({ color: "#10151c" }));
  lens.position.set(0.62, ACTIVE.height / 2 - 0.5, 0.34);
  display.add(panel, new Mesh(geometryOf(lit), screenMaterial(screen)), pill, lens);
  return display;
}

/** The back: carbon blue, the camera bar and the name. It shows when the phone turns right round. */
export function buildBack(materials: Materials, face: string, sharpness: number): Group {
  const back = new Group();
  const sheet = slab(GLASS, 0.08, 0.035, materials.back);
  sheet.position.z = -0.38;
  back.add(sheet, cameraBar(materials), nameplate(face, sharpness));
  return back;
}

function nameplate(face: string, sharpness: number): Mesh {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 320;
  const pen = canvas.getContext("2d");
  if (pen) {
    pen.fillStyle = "#ffc9d4";
    pen.font = `750 expanded 220px ${face}`;
    pen.textAlign = "center";
    pen.fillText("Pickup", 512, 235);
  }
  const plate = emptySolid();
  cap(plate, roundedOutline(3.6, 1.125, 0.05), 0, 0, true);
  const name = new Mesh(geometryOf(plate), new MeshBasicMaterial({ map: picture(canvas, sharpness), transparent: true, depthWrite: false }));
  name.rotation.y = Math.PI;
  name.position.set(0, -0.6, -0.4215);
  return name;
}

function cameraBar(materials: Materials): Group {
  const bar = new Group();
  bar.add(slab({ width: 5.7, height: 1.95, corner: 0.94 }, 0.2, 0.06, materials.metal));
  for (const x of [-1.75, 0.05]) {
    const rim = new Mesh(new CylinderGeometry(0.74, 0.76, 0.14, 56), materials.steel);
    const pane = new Mesh(new CylinderGeometry(0.67, 0.67, 0.15, 56), materials.gloss);
    const iris = new Mesh(new TorusGeometry(0.32, 0.045, 10, 48), materials.back);
    for (const part of [rim, pane]) part.rotation.x = Math.PI / 2;
    rim.position.set(x, 0, -0.13);
    pane.position.set(x, 0, -0.135);
    iris.position.set(x, 0, -0.205);
    bar.add(rim, pane, iris);
  }
  const lamp = new Mesh(new CylinderGeometry(0.24, 0.24, 0.05, 32), materials.plastic);
  lamp.rotation.x = Math.PI / 2;
  lamp.position.set(1.75, 0, -0.1);
  bar.add(lamp);
  bar.position.set(0, 5.35, -0.47);
  return bar;
}
