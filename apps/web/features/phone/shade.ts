import { Mesh, MeshBasicMaterial, PlaneGeometry } from "three";
import { PHONE } from "./body";
import { picture } from "./materials";
import type { Pose } from "./pose";
import type { Rig } from "./rig";

export interface Shade {
  mesh: Mesh;
  follow(rig: Rig, pose: Pose): void;
}

/** How far aside the box is drawn, so that only its shadow lands on the picture. */
const ASIDE = 1000;

/** A soft dark box. Safari cannot blur a canvas, but it can draw a shadow on one. */
function softBox(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 384;
  const pen = canvas.getContext("2d");
  if (!pen) return canvas;
  pen.shadowColor = "#1b1a4a";
  pen.shadowBlur = 44;
  pen.shadowOffsetX = ASIDE;
  pen.fillStyle = "#1b1a4a";
  pen.beginPath();
  pen.roundRect(64 - ASIDE, 64, 128, 256, 28);
  pen.fill();
  return canvas;
}

function shadeMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({ map: picture(softBox(), 1), transparent: true, depthWrite: false, toneMapped: false });
  // So faint a slope would show its steps: a grain less than one step wide hides them.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      "gl_FragColor.a += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 170.0;",
    );
  };
  return material;
}

/** The soft shadow the phone throws on the page behind it. */
export function createShade(): Shade {
  const material = shadeMaterial();
  const mesh = new Mesh(new PlaneGeometry(PHONE.width * 2, PHONE.height * 1.5), material);
  mesh.renderOrder = -1;
  return {
    mesh,
    follow: (rig, pose) => {
      const scale = rig.root.scale.x;
      // Edge on, a thin thing throws a thin shadow.
      const facing = Math.max(0.3, Math.abs(Math.cos((pose.turn * Math.PI) / 180)));
      mesh.scale.set(scale * facing, scale, 1);
      mesh.position.set(rig.root.position.x + scale * 0.9, rig.root.position.y - scale * 1.3, -9);
      material.opacity = 0.4 - 0.12 * pose.night;
    },
  };
}
