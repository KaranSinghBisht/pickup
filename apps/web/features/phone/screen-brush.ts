/** The screen's own size, in points. It is drawn larger than that, so it stays sharp. */
export const SCREEN = { width: 390, height: 838 } as const;

/** The site's colours (globals.css), for a canvas, which can't read them. */
export const INK = {
  carbon: "#2b2a8f", ink: "#1b1a4a", soft: "#5b5b84", slip: "#ffc9d4", slipLine: "#ee93a8", slipPale: "#ffe6eb",
  desk: "#edf0f8", rule: "#ccd2e6", answer: "#0c7a45", urgent: "#c4162f", white: "#ffffff",
} as const;

export interface Lettering {
  size: number;
  weight?: number;
  align?: CanvasTextAlign;
  /** The wide cut of the typeface, for headings. */
  wide?: boolean;
  colour?: string;
}

export interface Brush {
  pen: CanvasRenderingContext2D;
  /** Fills a box with round corners. */
  box(x: number, y: number, width: number, height: number, radius: number | number[], colour: string): void;
  /** Writes one line. `y` is the line's foot. */
  write(text: string, x: number, y: number, lettering: Lettering): void;
  /** Breaks `text` into lines no wider than `width`, for the same lettering. */
  wrap(text: string, width: number, lettering: Lettering): string[];
  /** Writes `text` over as many lines as it needs, and returns where the next line would go. */
  paragraph(text: string, x: number, y: number, width: number, lettering: Lettering & { leading: number }): number;
}

export function screenBrush(pen: CanvasRenderingContext2D, face: string): Brush {
  const choose = ({ size, weight = 400, align = "start", wide = false, colour = INK.ink }: Lettering) => {
    pen.font = wide ? `750 expanded ${size}px ${face}` : `${weight} ${size}px ${face}`;
    pen.textAlign = align;
    pen.fillStyle = colour;
  };
  const wrap = (text: string, width: number, lettering: Lettering): string[] => {
    choose(lettering);
    const lines: string[] = [];
    for (const word of text.split(" ")) {
      const longer = lines.length === 0 ? word : `${lines.at(-1)} ${word}`;
      const fits = pen.measureText(longer).width <= width;
      if (fits) lines.pop();
      lines.push(fits ? longer : word);
    }
    return lines;
  };
  const write = (text: string, x: number, y: number, lettering: Lettering) => {
    choose(lettering);
    pen.fillText(text, x, y);
  };
  return {
    pen, wrap, write,
    box: (x, y, width, height, radius, colour) => {
      pen.beginPath();
      pen.roundRect(x, y, width, height, radius);
      pen.fillStyle = colour;
      pen.fill();
    },
    paragraph: (text, x, y, width, lettering) => {
      const lines = wrap(text, width, lettering);
      lines.forEach((line, index) => write(line, x, y + index * lettering.leading, lettering));
      return y + lines.length * lettering.leading;
    },
  };
}
