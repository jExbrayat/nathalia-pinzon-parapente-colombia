/**
 * Dessine la carte cadeau dans un canvas. L'aperçu, les vignettes et l'image téléchargée
 * passent par cette seule fonction : le client reçoit exactement ce qu'il voit.
 */
import softFontUrl from '@fontsource-variable/fraunces/files/fraunces-latin-soft-normal.woff2?url';
import type { GiftDesignId } from '@/data/gift-cards';
import type { Gesture } from './photo-editor';

/** Carte postale A6 couchée (148 × 105 mm) : imprimable telle quelle. */
export const CARD_WIDTH = 1480;
export const CARD_HEIGHT = 1050;

export type Picture = HTMLImageElement | ImageBitmap | HTMLCanvasElement;
/** Cadrage : point de la photo placé au centre du cadre (de 0 à 1), et zoom à partir du plein cadre. */
export interface PhotoCrop {
  x: number;
  y: number;
  zoom: number;
}
/** Un peu au-dessus du milieu : c'est là que sont les visages. */
export const DEFAULT_CROP: PhotoCrop = { x: 0.5, y: 0.42, zoom: 1 };
const MAX_ZOOM = 5;

export interface GiftCard {
  design: GiftDesignId;
  title: string;
  recipientLabel: string;
  recipient: string;
  senderLabel: string;
  sender: string;
  message: string;
  flight: string;
  validity: string;
  /** Photo du client. Sans elle, la carte montre un dessin. */
  photo?: Picture;
  photoCrop?: PhotoCrop;
  logo?: Picture;
}

const DISPLAY = '"Fraunces Soft", "Fraunces Variable", Georgia, serif';
const BODY = '"Hanken Grotesk Variable", system-ui, sans-serif';
/** Couleurs de la charte, lues dans src/styles/tokens.css : les changer là-bas suffit. */
const tokens = getComputedStyle(document.documentElement);
const token = (name: string): string => tokens.getPropertyValue(`--${name}`).trim();
const [pink, pinkDeep, yellow, yellowStrong] = [token('pink'), token('pink-deep'), token('yellow'), token('yellow-strong')];
const [cyan, sky, skyStrong, teal] = [token('cyan'), token('sky'), token('sky-strong'), token('teal')];
const [plum, ink, white] = [token('plum'), token('ink'), token('white')];
/** Bleu et rouge du drapeau : seulement pour la voile tricolore, comme le filet du pied de page. */
const FLAG = { blue: '#1f6fff', red: '#f2273a' };

/** Un canvas ignore `font-variation-settings` : on déclare donc une version déjà arrondie, tirée du même fichier. */
async function loadSoftDisplay(): Promise<void> {
  const descriptors = { weight: '600', variationSettings: '"SOFT" 100' } as FontFaceDescriptors;
  document.fonts.add(await new FontFace('Fraunces Soft', `url(${softFontUrl})`, descriptors).load());
}

/** À attendre avant de dessiner : un canvas ne redessine pas quand une police arrive. */
export const loadCardFonts = (): Promise<unknown> =>
  Promise.all([
    loadSoftDisplay().catch(() => {}),
    document.fonts.load('600 80px "Fraunces Variable"'),
    document.fonts.load(`500 40px ${BODY}`),
  ]);

export async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

type Ctx = CanvasRenderingContext2D;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface TextStyle {
  size: number;
  minSize: number;
  weight: number;
  family: string;
  color: string;
  leading: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const coverScale = (picture: Picture, { w, h }: Box, zoom: number): number =>
  Math.max(w / picture.width, h / picture.height) * zoom;

/** Centre de la photo gardé assez loin des bords pour que le cadre reste toujours rempli. */
function limitCrop(picture: Picture, box: Box, crop: PhotoCrop): PhotoCrop {
  const zoom = clamp(crop.zoom, 1, MAX_ZOOM);
  const scale = coverScale(picture, box, zoom);
  const [halfX, halfY] = [box.w / scale / picture.width / 2, box.h / scale / picture.height / 2];
  return { zoom, x: clamp(crop.x, halfX, 1 - halfX), y: clamp(crop.y, halfY, 1 - halfY) };
}

/** Remplit la boîte sans déformer. */
function drawCover(ctx: Ctx, picture: Picture, box: Box, crop: PhotoCrop = DEFAULT_CROP): void {
  const { x, y, zoom } = limitCrop(picture, box, crop);
  const scale = coverScale(picture, box, zoom);
  const [sw, sh] = [box.w / scale, box.h / scale];
  ctx.drawImage(picture, x * picture.width - sw / 2, y * picture.height - sh / 2, sw, sh, box.x, box.y, box.w, box.h);
}

/** Applique un geste au cadrage : la photo suit le doigt, et le point visé ne bouge pas pendant le zoom. */
export function moveCrop(design: GiftDesignId, picture: Picture, crop: PhotoCrop, gesture: Gesture): PhotoCrop {
  const { frame } = designs[design];
  const start = limitCrop(picture, frame, crop);
  const zoom = clamp(start.zoom * (gesture.zoom ?? 1), 1, MAX_ZOOM);
  const [before, after] = [coverScale(picture, frame, start.zoom), coverScale(picture, frame, zoom)];
  const { dx = 0, dy = 0, x = frame.x + frame.w / 2, y = frame.y + frame.h / 2 } = gesture;
  const [fromX, fromY] = [x - frame.x - frame.w / 2, y - frame.y - frame.h / 2];
  return limitCrop(picture, frame, {
    zoom,
    x: start.x + ((fromX - dx) / before - fromX / after) / picture.width,
    y: start.y + ((fromY - dy) / before - fromY / after) / picture.height,
  });
}

function wrap(ctx: Ctx, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (let word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (ctx.measureText(candidate).width <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      // Mot plus long que la ligne : on le coupe.
      while (ctx.measureText(word).width > width && word.length > 1) {
        let end = word.length - 1;
        while (end > 1 && ctx.measureText(word.slice(0, end)).width > width) end--;
        lines.push(word.slice(0, end));
        word = word.slice(end);
      }
      line = word;
    }
    lines.push(line);
  }
  return lines;
}

/** Écrit dans la boîte en réduisant la taille si besoin. Renvoie le bas du texte. */
function drawText(ctx: Ctx, text: string, box: Box, style: TextStyle): number {
  if (!text) return box.y;
  let { size } = style;
  let lines: string[] = [];
  for (; ; size -= 2) {
    ctx.font = `${style.weight} ${size}px ${style.family}`;
    lines = wrap(ctx, text, box.w);
    const wholeWords = text.split(/\s+/).every((word) => ctx.measureText(word).width <= box.w);
    if ((wholeWords && lines.length * size * style.leading <= box.h) || size <= style.minSize) break;
  }
  const step = size * style.leading;
  lines = lines.slice(0, Math.max(1, Math.floor(box.h / step)));
  ctx.fillStyle = style.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => {
    ctx.fillText(line, box.x, box.y + index * step + size * 0.85);
  });
  return box.y + lines.length * step;
}

interface Palette {
  title: string;
  text: string;
  rule: string;
  /** Fond autour du timbre, pour ses dentelures. */
  background: string;
  /** Fond du timbre. */
  stamp?: string;
}

/** Côté image, à gauche. Le côté écrit occupe le reste. */
const PANEL: Box = { x: 0, y: 0, w: 640, h: CARD_HEIGHT };
const WRITING = { x: 700, w: CARD_WIDTH - 700 - 60 };
const STAMP: Box = { x: CARD_WIDTH - 60 - 212, y: 56, w: 212, h: 170 };

/** Timbre dentelé avec le logo, et son cachet. */
function drawStamp(ctx: Ctx, logo: Picture | undefined, { background, text, stamp = white }: Palette): void {
  const { x, y, w, h } = STAMP;
  ctx.fillStyle = stamp;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = background;
  ctx.beginPath();
  const hole = (cx: number, cy: number) => {
    ctx.moveTo(cx + 6, cy);
    ctx.arc(cx, cy, 6, 0, Math.PI * 2);
  };
  const [columns, rows] = [10, 8];
  for (let i = 0; i <= columns; i++) [y, y + h].forEach((cy) => hole(x + (i * w) / columns, cy));
  for (let i = 0; i <= rows; i++) [x, x + w].forEach((cx) => hole(cx, y + (i * h) / rows));
  ctx.fill();
  if (logo) {
    const width = w - 40;
    const height = (logo.height / logo.width) * width;
    ctx.drawImage(logo, x + 20, y + (h - height) / 2, width, height);
  }
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.strokeStyle = text;
  ctx.lineWidth = 4;
  for (const radius of [46, 32]) {
    ctx.beginPath();
    ctx.arc(x + 14, y + h + 2, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let row = 0; row < 3; row++) {
    ctx.beginPath();
    for (let step = 0; step <= 40; step++) {
      ctx.lineTo(x + 66 + step * 4, y + h - 12 + row * 15 + Math.sin(step / 3) * 4);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Côté écrit : titre, timbre, message, puis les lignes « Para », « De parte de » et le vol. */
function drawWriting(ctx: Ctx, card: GiftCard, palette: Palette): void {
  const { x, w } = WRITING;
  const display = { weight: 600, family: DISPLAY, leading: 1.08 };
  const body = { weight: 500, family: BODY, leading: 1.28, color: palette.text };

  drawStamp(ctx, card.logo, palette);
  const titleWidth = STAMP.x - 60 - x;
  const titleEnd = drawText(ctx, card.title, { x, y: 50, w: titleWidth, h: 240 }, { ...display, size: 100, minSize: 60, color: palette.title });

  const rows = [
    { label: card.recipientLabel, value: card.recipient },
    { label: card.senderLabel, value: card.sender },
    { label: '', value: card.flight },
  ];
  const [rowHeight, rowsEnd] = [88, 960];
  const rowsStart = rowsEnd - rows.length * rowHeight;
  rows.forEach(({ label, value }, index) => {
    const y = rowsStart + index * rowHeight;
    ctx.font = `500 36px ${BODY}`;
    const labelWidth = label ? ctx.measureText(label).width + 20 : 0;
    const base = y + rowHeight - 16;
    ctx.fillStyle = palette.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x, base);
    let size = 54;
    do ctx.font = `600 ${size}px ${DISPLAY}`;
    while (ctx.measureText(value).width > w - labelWidth && (size -= 2) > 20);
    ctx.fillText(value, x + labelWidth, base);
    ctx.fillStyle = palette.rule;
    ctx.fillRect(x, y + rowHeight - 3, w, 3);
  });
  drawText(ctx, card.validity, { x, y: rowsEnd + 16, w, h: 40 }, { ...body, size: 28, minSize: 20 });

  const messageStart = Math.max(titleEnd, STAMP.y + STAMP.h + 50) + 22;
  drawText(ctx, card.message, { x, y: messageStart, w, h: rowsStart - messageStart }, { ...body, size: 56, minSize: 30 });
}

function polygon(ctx: Ctx, color: string, points: readonly (readonly [number, number])[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Rayons de soleil en points, repris du logo. */
function drawRays(ctx: Ctx, { x, y, w, h }: Box, color: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.beginPath();
  const [cx, cy, radius] = [x + w * 0.72, y + h, w * 1.3];
  for (let angle = -200; angle < 20; angle += 32) {
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, (angle * Math.PI) / 180, ((angle + 15) * Math.PI) / 180);
  }
  ctx.clip();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let px = x; px < x + w; px += 24) {
    for (let py = y; py < y + h; py += 24) {
      ctx.moveTo(px + 7, py);
      ctx.arc(px, py, 7, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

/** Guirlande de fanions. */
function drawBunting(ctx: Ctx, y: number, sag: number, offset: number): void {
  const colors = [pink, white, cyan, pink, plum];
  const height = (x: number) => y + sag * (1 - ((x - PANEL.w / 2) / (PANEL.w / 2)) ** 2);
  const width = 88;
  for (let index = -1; index * 108 < PANEL.w + 108; index++) {
    const x = index * 108 + offset;
    const [a, b] = [height(x), height(x + width)];
    polygon(ctx, colors[(index + 5) % colors.length] ?? pink, [
      [x, a],
      [x + width, b],
      [x + width / 2, (a + b) / 2 + 108],
    ]);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= PANEL.w; x += 20) ctx.lineTo(x, height(x));
  ctx.stroke();
}

/** Frise géométrique peinte, comme sur les chivas. */
function drawChivaBand(ctx: Ctx, y: number, height: number): void {
  ctx.fillStyle = pink;
  ctx.fillRect(0, y, PANEL.w, height);
  const step = 90;
  const middle = y + height / 2;
  for (let x = 0; x < PANEL.w; x += step) {
    const diamond = (half: number, color: string) =>
      polygon(ctx, color, [
        [x + step / 2, middle - (half * height) / step],
        [x + step / 2 + half, middle],
        [x + step / 2, middle + (half * height) / step],
        [x + step / 2 - half, middle],
      ]);
    diamond(45, yellow);
    diamond(28, plum);
    diamond(12, white);
  }
  ctx.fillStyle = ink;
  ctx.fillRect(0, y - 6, PANEL.w, 6);
  ctx.fillRect(0, y + height, PANEL.w, 6);
}

function heartPath(ctx: Ctx, { x, y, w, h }: Box): void {
  const px = (value: number) => x + value * w;
  const py = (value: number) => y + value * h;
  ctx.beginPath();
  ctx.moveTo(px(0.5), py(1));
  ctx.bezierCurveTo(px(0.36), py(0.86), px(0), py(0.64), px(0), py(0.3));
  ctx.bezierCurveTo(px(0), py(0.1), px(0.13), py(0), px(0.27), py(0));
  ctx.bezierCurveTo(px(0.38), py(0), px(0.46), py(0.04), px(0.5), py(0.12));
  ctx.bezierCurveTo(px(0.54), py(0.04), px(0.62), py(0), px(0.73), py(0));
  ctx.bezierCurveTo(px(0.87), py(0), px(1), py(0.1), px(1), py(0.3));
  ctx.bezierCurveTo(px(1), py(0.64), px(0.64), py(0.86), px(0.5), py(1));
  ctx.closePath();
}

/* Dessins affichés quand le client n'ajoute pas de photo. */

/** Voile vue de face, en bandes de couleur, avec ses suspentes. Renvoie le point d'accroche. */
function drawWing(ctx: Ctx, cx: number, top: number, width: number, colors: readonly string[], lines: string): [number, number] {
  const curve = (t: number) => top + width * 0.24 * t * t;
  const thickness = (t: number) => width * 0.15 * Math.sqrt(Math.max(0, 1 - t * t * 0.94));
  const x = (t: number) => cx + (t * width) / 2;
  const hang: [number, number] = [cx, top + width * 0.72];
  ctx.strokeStyle = lines;
  ctx.lineWidth = Math.max(1.5, width / 260);
  ctx.beginPath();
  for (let t = -0.96; t <= 0.97; t += 0.16) {
    ctx.moveTo(x(t), curve(t) + thickness(t) * 0.9);
    ctx.lineTo(hang[0] + Math.sign(t) * width * 0.03, hang[1]);
  }
  ctx.stroke();
  const cells = colors.length;
  colors.forEach((color, cell) => {
    const start = -1 + (2 * cell) / cells;
    // Léger recouvrement : pas de liseré entre deux bandes.
    const end = Math.min(1, start + 2 / cells + 0.004);
    const steps = Array.from({ length: 13 }, (_, step) => start + ((end - start) * step) / 12);
    polygon(ctx, color, [
      ...steps.map((t) => [x(t), curve(t)] as const),
      ...steps.reverse().map((t) => [x(t), curve(t) + thickness(t)] as const),
    ]);
  });
  return hang;
}

/** Personne assise dans sa sellette, de profil. `size` : hauteur approximative. */
function drawFlyer(ctx: Ctx, x: number, y: number, size: number, body: string, helmet: string): void {
  const line = (width: number, points: readonly (readonly [number, number])[]) => {
    ctx.lineWidth = width * size;
    ctx.beginPath();
    points.forEach(([px, py], index) =>
      index ? ctx.lineTo(x + px * size, y + py * size) : ctx.moveTo(x + px * size, y + py * size),
    );
    ctx.stroke();
  };
  ctx.save();
  ctx.strokeStyle = body;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  line(0.26, [[0, 0.34], [-0.04, 0.68]]);
  line(0.15, [[0, 0.76], [0.38, 0.7], [0.62, 0.92]]);
  line(0.09, [[0.02, 0.36], [0.2, 0.14], [0.16, -0.12]]);
  ctx.fillStyle = helmet;
  ctx.beginPath();
  ctx.arc(x + 0.02 * size, y + 0.05 * size, 0.15 * size, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Voile et ses deux passagers. */
function drawTandem(ctx: Ctx, cx: number, top: number, width: number, colors: readonly string[], ink: string, helmets: readonly [string, string]): void {
  const [x, y] = drawWing(ctx, cx, top, width, colors, ink);
  const size = width * 0.2;
  drawFlyer(ctx, x - size * 0.22, y - size * 0.02, size, ink, helmets[0]);
  drawFlyer(ctx, x + size * 0.16, y + size * 0.14, size, ink, helmets[1]);
}

/** Crête de montagne : une ligne brisée remplie jusqu'à `bottom`. */
function drawRidge(ctx: Ctx, color: string, bottom: number, heights: readonly number[]): void {
  const step = PANEL.w / (heights.length - 1);
  polygon(ctx, color, [[0, bottom], ...heights.map((y, index) => [index * step, y] as const), [PANEL.w, bottom]]);
}

function drawBalloon(ctx: Ctx, x: number, y: number, radius: number, color: string, [tx, ty]: readonly [number, number]): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x, y + radius * 1.2);
  ctx.quadraticCurveTo(x, (y + ty) / 2 + 60, tx, ty);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();
  polygon(ctx, color, [[x, y + radius * 1.12], [x - 11, y + radius * 1.36], [x + 11, y + radius * 1.36]]);
}

const TRICOLOR = [yellow, yellow, yellow, FLAG.blue, FLAG.blue, FLAG.red, FLAG.red];

interface Design {
  palette: Palette;
  /** Emplacement de la photo du client. */
  frame: Box;
  /** Dessine le côté image, déjà détouré. */
  panel(ctx: Ctx, card: GiftCard): void;
  /** Motif derrière le texte. */
  pattern?(ctx: Ctx, box: Box): void;
}

/** Haut de la frise de la carte des parceros. */
const CHIVA_TOP = 930;

function fillPanel(ctx: Ctx, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
}

/** Contrastes : titres et textes suivent les paires vérifiées de design/README.md. */
const designs: Record<GiftDesignId, Design> = {
  classic: {
    palette: { title: ink, text: ink, rule: ink, background: yellow },
    frame: PANEL,
    pattern: (ctx, box) => drawRays(ctx, box, yellowStrong),
    panel(ctx, card) {
      if (card.photo) return drawCover(ctx, card.photo, this.frame, card.photoCrop);
      fillPanel(ctx, sky);
      drawRidge(ctx, skyStrong, PANEL.h, [760, 690, 730, 610, 680, 590, 670, 720]);
      drawRidge(ctx, cyan, PANEL.h, [820, 870, 790, 850, 890, 800, 760, 830]);
      // La mesa : un plateau, comme Ruitoque.
      drawRidge(ctx, teal, PANEL.h, [900, 905, 912, 960, 985, 965, 990, 970]);
      drawTandem(ctx, 320, 150, 560, TRICOLOR, ink, [pink, yellow]);
    },
  },
  birthday: {
    palette: { title: white, text: white, rule: 'rgb(255 255 255 / 0.6)', background: pink },
    // La guirlande pend surtout au-dessus de la photo, pour ne pas cacher un visage.
    frame: { ...PANEL, y: 100, h: PANEL.h - 100 },
    pattern: (ctx, box) => drawRays(ctx, box, pinkDeep),
    panel(ctx, card) {
      fillPanel(ctx, yellow);
      if (card.photo) {
        drawCover(ctx, card.photo, this.frame, card.photoCrop);
      } else {
        drawRays(ctx, PANEL, yellowStrong);
        const knot = [330, 742] as const;
        drawBalloon(ctx, 110, 640, 60, pink, knot);
        drawBalloon(ctx, 214, 726, 52, cyan, knot);
        drawBalloon(ctx, 92, 812, 48, white, knot);
        drawTandem(ctx, 350, 270, 540, [pink, white, pink, cyan, pink, white, pink], ink, [pink, white]);
      }
      drawBunting(ctx, 4, 36, 0);
    },
  },
  love: {
    palette: { title: pinkDeep, text: ink, rule: pink, background: sky },
    frame: { x: 44, y: 262, w: 552, h: 510 },
    panel(ctx, card) {
      fillPanel(ctx, pink);
      const heart = this.frame;
      ctx.save();
      heartPath(ctx, heart);
      ctx.clip();
      if (card.photo) {
        drawCover(ctx, card.photo, heart, card.photoCrop);
      } else {
        ctx.fillStyle = white;
        ctx.fillRect(heart.x, heart.y, heart.w, heart.h);
        drawTandem(ctx, PANEL.w / 2, 370, 360, [pink, yellow, pink, yellow, pink, yellow, pink], ink, [pink, cyan]);
      }
      ctx.restore();
    },
  },
  friend: {
    palette: { title: pink, text: ink, rule: ink, background: white, stamp: sky },
    frame: { ...PANEL, h: CHIVA_TOP },
    panel(ctx, card) {
      if (card.photo) {
        drawCover(ctx, card.photo, this.frame, card.photoCrop);
      } else {
        // Deux parceros, deux voiles.
        fillPanel(ctx, cyan);
        drawRidge(ctx, teal, CHIVA_TOP, [830, 780, 815, 740, 790, 850, 800, 760]);
        const wings = [
          { x: 245, y: 80, width: 420, colors: [pink, yellow, pink, yellow, pink], helmet: pink },
          { x: 440, y: 480, width: 330, colors: [white, plum, white, plum, white], helmet: yellow },
        ];
        for (const { x, y, width, colors, helmet } of wings) {
          const [hx, hy] = drawWing(ctx, x, y, width, colors, ink);
          drawFlyer(ctx, hx, hy, width * 0.22, ink, helmet);
        }
      }
      drawChivaBand(ctx, CHIVA_TOP, PANEL.h - CHIVA_TOP);
    },
  },
};

/** Le canvas peut être moins large que la carte : on n'en voit alors que la gauche, le côté image. */
export function drawGiftCard(canvas: HTMLCanvasElement, card: GiftCard): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const scale = canvas.height / CARD_HEIGHT;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  const design = designs[card.design];
  const { palette } = design;
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  design.pattern?.(ctx, { x: PANEL.w, y: 0, w: CARD_WIDTH - PANEL.w, h: CARD_HEIGHT });
  ctx.save();
  ctx.beginPath();
  ctx.rect(PANEL.x, PANEL.y, PANEL.w, PANEL.h);
  ctx.clip();
  design.panel(ctx, card);
  ctx.restore();
  drawWriting(ctx, card, palette);
}
