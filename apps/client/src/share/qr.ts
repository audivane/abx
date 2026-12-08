import { encode } from "uqr";

/** The Audivane wave mark (assets/brand/audivane-mark.svg), 256 × 256 viewBox. */
export const BRAND_MARK_PATHS = Object.freeze([
  "M139.57 128.02Q128.11 93.63 114.54 79.54Q114.1 75.92 112.4 72.68Q110.69 69.45 107.96 67.03Q105.22 64.61 101.8 63.31Q98.39 62.02 94.73 62.02Q91.37 62.02 88.2 63.12Q85.02 64.22 82.38 66.3Q79.74 68.38 77.93 71.21Q76.12 74.03 75.33 77.3Q60.71 88.89 47.09 118.32Q33.63 147.41 28.2 147.41Q25.77 147.41 23.53 148.33Q21.29 149.26 19.57 150.98Q17.86 152.69 16.93 154.94Q16 157.18 16 159.6Q16 162.03 16.93 164.27Q17.86 166.51 19.57 168.23Q21.29 169.94 23.53 170.87Q25.77 171.8 28.2 171.8Q49.22 171.8 69.23 128.56Q78.67 108.17 85.88 99.87Q86.91 100.38 87.99 100.77Q89.07 101.15 90.19 101.42Q91.3 101.68 92.44 101.81Q93.58 101.94 94.73 101.94Q95.64 101.94 96.55 101.86Q97.45 101.78 98.35 101.61Q99.24 101.45 100.12 101.2Q101 100.95 101.85 100.63Q108.03 110.55 116.43 135.74Q135.84 193.98 161.27 193.98Q185.29 193.98 208.08 158.8Q221.2 138.53 227.8 138.53Q230.23 138.53 232.47 137.61Q234.71 136.68 236.43 134.96Q238.14 133.25 239.07 131Q240 128.76 240 126.34Q240 123.91 239.07 121.67Q238.14 119.43 236.43 117.71Q234.71 116 232.47 115.07Q230.23 114.14 227.8 114.14Q207.94 114.14 187.6 145.54Q172.03 169.58 161.27 169.58Q153.43 169.58 139.57 128.02Z",
]);
const MARK_VIEWBOX = 256;
const DARK = "#0b1020";
const LIGHT = "#ffffff";
const QUIET_ZONE = 4;
/**
 * Share of the symbol width the logo plate may cover. Level H restores 30% of
 * codewords; a plate of 22% width covers under 5% of the modules, which leaves
 * a wide margin for print and camera noise.
 */
const LOGO_WIDTH_RATIO = 0.22;

export interface QrModel {
  /** Modules per side, including the quiet zone. */
  readonly size: number;
  /** `dark[y][x]`, with the modules under the logo plate cleared. */
  readonly dark: readonly (readonly boolean[])[];
  /** Logo plate in module units (square, centred). */
  readonly plate: { readonly x: number; readonly width: number };
}

export function qrModel(text: string): QrModel {
  const qr = encode(text, { ecc: "H", border: QUIET_ZONE });
  const symbol = qr.size - 2 * QUIET_ZONE;
  // Odd plate widths keep it centred on whole modules.
  let width = Math.max(3, Math.floor(symbol * LOGO_WIDTH_RATIO));
  if (width % 2 === 0) width -= 1;
  const x = Math.floor((qr.size - width) / 2);
  const dark = qr.data.map((row, y) =>
    row.map((on, column) =>
      on && !(column >= x && column < x + width && y >= x && y < x + width),
    ),
  );
  return { size: qr.size, dark, plate: { x, width } };
}

function modulePath(model: QrModel): string {
  const parts: string[] = [];
  model.dark.forEach((row, y) => {
    let run = -1;
    for (let x = 0; x <= row.length; x += 1) {
      const on = x < row.length && row[x];
      if (on && run < 0) run = x;
      if (!on && run >= 0) {
        parts.push(`M${run} ${y}h${x - run}v1h${run - x}z`);
        run = -1;
      }
    }
  });
  return parts.join("");
}

/** Mark placement inside the plate, in module units. */
function markBox(model: QrModel): { x: number; size: number } {
  const inset = model.plate.width * 0.12;
  return { x: model.plate.x + inset, size: model.plate.width - 2 * inset };
}

export function qrSvg(model: QrModel, title: string): string {
  const { size, plate } = model;
  const mark = markBox(model);
  const scale = mark.size / MARK_VIEWBOX;
  const escaped = title.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 8}" height="${size * 8}" shape-rendering="crispEdges">` +
    `<title>${escaped}</title>` +
    `<rect width="${size}" height="${size}" fill="${LIGHT}"/>` +
    `<path fill="${DARK}" d="${modulePath(model)}"/>` +
    `<rect x="${plate.x}" y="${plate.x}" width="${plate.width}" height="${plate.width}" rx="${plate.width * 0.18}" fill="${LIGHT}"/>` +
    `<g fill="${DARK}" shape-rendering="geometricPrecision" transform="translate(${mark.x} ${mark.x}) scale(${scale})">` +
    BRAND_MARK_PATHS.map((d) => `<path d="${d}"/>`).join("") +
    `</g></svg>`
  );
}

/** Draw onto a canvas context at `scale` pixels per module (PNG export). */
export function drawQr(ctx: CanvasRenderingContext2D, model: QrModel, scale: number): void {
  const { size, plate } = model;
  ctx.fillStyle = LIGHT;
  ctx.fillRect(0, 0, size * scale, size * scale);
  ctx.fillStyle = DARK;
  model.dark.forEach((row, y) =>
    row.forEach((on, x) => {
      if (on) ctx.fillRect(x * scale, y * scale, scale, scale);
    }),
  );
  ctx.fillStyle = LIGHT;
  ctx.beginPath();
  ctx.roundRect(plate.x * scale, plate.x * scale, plate.width * scale, plate.width * scale, plate.width * 0.18 * scale);
  ctx.fill();
  const mark = markBox(model);
  ctx.save();
  ctx.translate(mark.x * scale, mark.x * scale);
  ctx.scale((mark.size * scale) / MARK_VIEWBOX, (mark.size * scale) / MARK_VIEWBOX);
  ctx.fillStyle = DARK;
  for (const d of BRAND_MARK_PATHS) ctx.fill(new Path2D(d));
  ctx.restore();
}
