import {
  CanvasTexture, Color, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace,
} from "three";

/** What the phone is made of. */
export interface Materials {
  metal: MeshPhysicalMaterial;
  steel: MeshStandardMaterial;
  back: MeshPhysicalMaterial;
  black: MeshStandardMaterial;
  gloss: MeshPhysicalMaterial;
  plastic: MeshStandardMaterial;
}

/** Fine lines along the metal, as brushing leaves them: only how rough it is changes. */
function brushed(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  let seed = 7;
  for (let y = 0; pen && y < canvas.height; y += 1) {
    seed = (seed * 16807) % 2147483647;
    const rough = 150 + Math.round((seed / 2147483647) * 70);
    pen.fillStyle = `rgb(${rough}, ${rough}, ${rough})`;
    pen.fillRect(0, y, canvas.width, 1);
  }
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(0.3, 3.2);
  return texture;
}

export function createMaterials(): Materials {
  return {
    metal: new MeshPhysicalMaterial({ color: "#bfc2dc", metalness: 1, roughness: 0.36, roughnessMap: brushed() }),
    steel: new MeshStandardMaterial({ color: "#a7aabb", metalness: 1, roughness: 0.34 }),
    back: new MeshPhysicalMaterial({ color: "#2b2a8f", metalness: 0.25, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    black: new MeshStandardMaterial({ color: "#0a0b0b", metalness: 0, roughness: 0.55 }),
    gloss: new MeshPhysicalMaterial({ color: "#030404", metalness: 0, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 }),
    plastic: new MeshStandardMaterial({ color: "#8a8ca0", metalness: 0.1, roughness: 0.6 }),
  };
}

/** A picture drawn by hand, as a texture that stays sharp when it is seen at an angle. */
export function picture(canvas: HTMLCanvasElement, sharpness: number): CanvasTexture {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = sharpness;
  return texture;
}

/** The lit screen: it shows its picture exactly as drawn, whatever the light. */
export function screenMaterial(texture: CanvasTexture): MeshBasicMaterial {
  return new MeshBasicMaterial({ map: texture, color: new Color("#ffffff"), toneMapped: false });
}
