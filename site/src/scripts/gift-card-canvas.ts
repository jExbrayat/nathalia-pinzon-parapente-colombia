/**
 * Dessine la carte cadeau dans un canvas. L'aperçu, les vignettes et l'image téléchargée
 * passent par cette seule fonction : le client reçoit exactement ce qu'il voit.
 */
import softFontUrl from '@fontsource-variable/fraunces/files/fraunces-latin-soft-normal.woff2?url';
import type { GiftDesignId } from '@/data/gift-cards';
import type { Gesture } from './photo-editor';

/** Format A6 couché (148 × 105 mm) : imprimable tel quel. */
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
  /** Photo du client. Sans elle, le paysage reste seul et le texte prend toute la largeur. */
  photo?: Picture;
  photoCrop?: PhotoCrop;
  logo?: Picture;
  /** Tandem au coucher du soleil, en haut de toutes les cartes. */
  background?: Picture;
}

const DISPLAY = '"Fraunces Soft", "Fraunces Variable", Georgia, serif';
const BODY = '"Hanken Grotesk Variable", system-ui, sans-serif';
/** Couleurs de la charte, lues dans src/styles/tokens.css : les changer là-bas suffit. */
const tokens = getComputedStyle(document.documentElement);
const token = (name: string): string => tokens.getPropertyValue(`--${name}`).trim();
const [pink, yellow, cyan, teal] = [token('pink'), token('yellow'), token('cyan'), token('teal')];
const [red, plum, ink, white] = [token('red'), token('plum'), token('ink'), token('white')];
/** Bleu et rouge du drapeau : seulement pour le liseré tricolore, comme le filet du pied de page. */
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
  balanced?: boolean;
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
  if (style.balanced && lines.length > 1) {
    // Même nombre de lignes, mais de longueurs proches : pas de mot seul à la fin.
    const longestWord = Math.max(...text.split(/\s+/).map((word) => ctx.measureText(word).width));
    for (let width = box.w - 10; width > Math.max(box.w / 2, longestWord); width -= 10) {
      const narrower = wrap(ctx, text, width);
      if (narrower.length > lines.length) break;
      lines = narrower;
    }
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
  background: string;
  title: string;
  text: string;
  rule: string;
}

/** Hauteur du paysage. Le côté écrit occupe le reste. */
const SKY_HEIGHT = 590;
const MARGIN = 76;
/** Photo du client, à cheval sur le paysage et le côté écrit. */
const PHOTO: Box = { x: 942, y: 364, w: 450, h: 608 };
const HEART: Box = { x: 908, y: 372, w: 516, h: 548 };
/** Partie de la carte montrée quand le client ajuste sa photo. Mêmes proportions que le canvas de PhotoEditor.astro. */
export const PHOTO_VIEW: Box = { x: 868, y: 300, w: 612, h: 750 };

const labelWidth = (ctx: Ctx, label: string): number => {
  ctx.font = `500 27px ${BODY}`;
  return label ? ctx.measureText(label).width + 14 : 0;
};

/** Vrai si la valeur tient sur la ligne sans devenir trop petite à lire. */
function fitsRow(ctx: Ctx, label: string, value: string, width: number): boolean {
  const indent = labelWidth(ctx, label);
  ctx.font = `600 28px ${DISPLAY}`;
  return ctx.measureText(value).width <= width - indent;
}

/** Ligne soulignée : petit libellé, puis la valeur, réduite si elle est trop longue. */
function drawRow(ctx: Ctx, label: string, value: string, { x, w }: Pick<Box, 'x' | 'w'>, bottom: number, palette: Palette): void {
  const base = bottom - 17;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.text;
  const indent = labelWidth(ctx, label);
  ctx.fillText(label, x, base);
  let size = 42;
  do ctx.font = `600 ${size}px ${DISPLAY}`;
  while (ctx.measureText(value).width > w - indent && (size -= 2) > 18);
  ctx.fillText(value, x + indent, base);
  ctx.fillStyle = palette.rule;
  ctx.fillRect(x, bottom - 3, w, 3);
}

/** Côté écrit. Avec une photo, tout tient à gauche ; sans photo, les noms et le vol passent à droite. */
function drawWriting(ctx: Ctx, card: GiftCard, palette: Palette, bandHeight: number): void {
  const title = { weight: 600, family: DISPLAY, leading: 1.06, color: palette.title, balanced: true };
  const body = { weight: 500, family: BODY, leading: 1.3, color: palette.text, balanced: true };
  const shift = bandHeight / 2;
  // Un long message prend un peu de la place du titre.
  const isLong = card.message.length > 110;
  const x = MARGIN;
  if (card.photo) {
    const w = 790;
    const half = (w - 40) / 2;
    const [recipient, sender] = [[card.recipientLabel, card.recipient], [card.senderLabel, card.sender]] as const;
    // Noms courts côte à côte ; sinon, une ligne chacun.
    const sideBySide = fitsRow(ctx, ...recipient, half) && fitsRow(ctx, ...sender, half);
    const [recipientEnd, senderEnd, flightEnd] = sideBySide ? [884, 884, 958] : [842, 900, 958];
    const titleEnd = drawText(ctx, card.title, { x, y: 622 + shift, w, h: 84 }, { ...title, size: isLong ? 56 : 76, minSize: 44 });
    const top = titleEnd + 8;
    drawText(ctx, card.message, { x, y: top, w, h: recipientEnd - 56 - top }, { ...body, size: 33, minSize: 16 });
    drawRow(ctx, ...recipient, { x, w: sideBySide ? half : w }, recipientEnd, palette);
    drawRow(ctx, ...sender, sideBySide ? { x: x + half + 40, w: half } : { x, w }, senderEnd, palette);
    drawRow(ctx, '', card.flight, { x, w }, flightEnd, palette);
  } else {
    const w = 660;
    const titleSize = isLong ? 62 : 88;
    const titleEnd = drawText(ctx, card.title, { x, y: 644 + shift, w, h: 190 }, { ...title, size: titleSize, minSize: 50 });
    const top = titleEnd + 14;
    drawText(ctx, card.message, { x, y: top, w, h: 972 - top }, { ...body, size: 33, minSize: 20 });
    const side = { x: 800, w: CARD_WIDTH - 800 - MARGIN };
    drawRow(ctx, card.recipientLabel, card.recipient, side, 730 + shift, palette);
    drawRow(ctx, card.senderLabel, card.sender, side, 814 + shift, palette);
    drawRow(ctx, '', card.flight, side, 898 + shift, palette);
  }
  drawText(ctx, card.validity, { x, y: 984, w: 790, h: 32 }, { ...body, size: 23, minSize: 16 });
}

function polygon(ctx: Ctx, color: string, points: readonly (readonly [number, number])[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Ombre douce sous la photo. Ses dimensions ne suivent pas l'échelle du canvas : on l'applique donc ici. */
function withShadow(ctx: Ctx, draw: () => void): void {
  const scale = ctx.getTransform().a;
  ctx.save();
  ctx.shadowColor = 'rgb(67 12 87 / 0.28)';
  ctx.shadowBlur = 34 * scale;
  ctx.shadowOffsetY = 10 * scale;
  draw();
  ctx.restore();
}

/** Photo au bord blanc. */
function drawFramedPhoto(ctx: Ctx, photo: Picture, box: Box, crop?: PhotoCrop): void {
  ctx.fillStyle = white;
  withShadow(ctx, () => ctx.fillRect(box.x - 12, box.y - 12, box.w + 24, box.h + 24));
  drawCover(ctx, photo, box, crop);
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

/** Photo découpée en coeur, bordée de blanc puis de rose. */
function drawHeartPhoto(ctx: Ctx, photo: Picture, box: Box, crop?: PhotoCrop): void {
  heartPath(ctx, { x: box.x - 18, y: box.y - 18, w: box.w + 36, h: box.h + 40 });
  ctx.fillStyle = ctx.strokeStyle = pink;
  ctx.lineWidth = 24;
  ctx.lineJoin = 'round';
  withShadow(ctx, () => ctx.stroke());
  ctx.fillStyle = white;
  ctx.fill();
  ctx.save();
  heartPath(ctx, box);
  ctx.clip();
  drawCover(ctx, photo, box, crop);
  ctx.restore();
}

/** Guirlande de fanions, suspendue au bord haut entre deux points. */
function drawBunting(ctx: Ctx, from: number, to: number, offset: number): void {
  const colors = [pink, white, yellow, cyan];
  const count = 9;
  const at = (t: number): [number, number] => [from + (to - from) * t, -6 + 184 * t * (1 - t)];
  for (let index = 0; index < count; index++) {
    const [a, b] = [at((index + 0.1) / count), at((index + 0.9) / count)];
    polygon(ctx, colors[(index + offset) % colors.length] ?? pink, [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 62]]);
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let step = 0; step <= 50; step++) ctx.lineTo(...at(step / 50));
  ctx.stroke();
}

function drawBalloon(ctx: Ctx, x: number, y: number, radius: number, color: string, [tx, ty]: readonly [number, number]): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + radius * 1.2);
  ctx.quadraticCurveTo(x, (y + ty) / 2 + 30, tx, ty);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 1.18, 0, 0, Math.PI * 2);
  ctx.fill();
  polygon(ctx, color, [[x, y + radius * 1.1], [x - 8, y + radius * 1.36], [x + 8, y + radius * 1.36]]);
}

type Heart = readonly [x: number, y: number, size: number, angle: number, color: string];

/** Petit coeur penché, centré sur un point. */
function drawHeart(ctx: Ctx, [x, y, size, angle, color]: Heart): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  heartPath(ctx, { x: -size / 2, y: -size * 0.475, w: size, h: size * 0.95 });
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** Bandes horizontales à cheval sur la limite entre le paysage et le côté écrit. */
function drawStripes(ctx: Ctx, stripes: readonly (readonly [string, number])[]): void {
  let y = SKY_HEIGHT - stripes.reduce((sum, [, height]) => sum + height, 0) / 2;
  for (const [color, height] of stripes) {
    ctx.fillStyle = color;
    ctx.fillRect(0, y, CARD_WIDTH, height);
    y += height;
  }
}

/** Frise géométrique peinte, comme sur les chivas. */
function drawChivaBand(ctx: Ctx): void {
  drawStripes(ctx, [[ink, 4], [pink, 48], [ink, 4]]);
  const step = 54;
  for (let x = -7; x < CARD_WIDTH; x += step) {
    const center = x + step / 2;
    for (const [half, color] of [[27, yellow], [17, plum], [7, white]] as const) {
      const height = (half * 48) / step;
      polygon(ctx, color, [[center, SKY_HEIGHT - height], [center + half, SKY_HEIGHT], [center, SKY_HEIGHT + height], [center - half, SKY_HEIGHT]]);
    }
  }
}

interface Design {
  palette: Palette;
  /** Emplacement de la photo du client. */
  frame: Box;
  /** Hauteur de la bande entre le paysage et le côté écrit : le texte descend d'autant. */
  band?: number;
  /** Éléments propres au modèle, sous la photo du client. */
  decorate?(ctx: Ctx, hasPhoto: boolean): void;
  drawPhoto(ctx: Ctx, photo: Picture, box: Box, crop?: PhotoCrop): void;
}

const framed = { frame: PHOTO, drawPhoto: drawFramedPhoto };

/** Contrastes : titres et textes suivent les paires vérifiées de design/README.md. */
const designs: Record<GiftDesignId, Design> = {
  classic: {
    ...framed,
    palette: { background: pink, title: white, text: white, rule: 'rgb(255 255 255 / 0.6)' },
  },
  birthday: {
    ...framed,
    palette: { background: yellow, title: ink, text: ink, rule: ink },
    decorate(ctx, hasPhoto) {
      drawBunting(ctx, 330, 905, 0);
      drawBunting(ctx, 905, 1490, 1);
      // Avec une photo, les ballons sont attachés à son cadre.
      if (hasPhoto) {
        const knot = [1167, 354] as const;
        drawBalloon(ctx, 1085, 218, 40, pink, knot);
        drawBalloon(ctx, 1168, 170, 46, yellow, knot);
        drawBalloon(ctx, 1252, 226, 38, white, knot);
      } else {
        const knot = [1222, 470] as const;
        drawBalloon(ctx, 1120, 250, 50, pink, knot);
        drawBalloon(ctx, 1225, 190, 58, yellow, knot);
        drawBalloon(ctx, 1325, 262, 46, white, knot);
        ctx.beginPath();
        ctx.moveTo(...knot);
        ctx.quadraticCurveTo(1205, 500, 1226, 530);
        ctx.stroke();
      }
    },
  },
  love: {
    palette: { background: red, title: white, text: white, rule: 'rgb(255 255 255 / 0.65)' },
    frame: HEART,
    drawPhoto: drawHeartPhoto,
    decorate(ctx, hasPhoto) {
      drawStripes(ctx, [[pink, 24]]);
      const hearts: readonly Heart[] = hasPhoto
        ? [[1130, 240, 84, -0.2, pink], [1235, 150, 112, 0.12, red], [1345, 235, 62, 0.25, white], [1120, 110, 44, 0.15, white], [1375, 95, 52, -0.15, pink]]
        : [[1060, 330, 150, -0.18, pink], [1245, 220, 210, 0.1, red], [1400, 380, 104, 0.22, white], [1065, 145, 70, 0.15, white], [1400, 90, 82, -0.15, pink], [1215, 455, 64, -0.1, pink]];
      for (const heart of hearts) drawHeart(ctx, heart);
    },
  },
  friend: {
    ...framed,
    palette: { background: cyan, title: ink, text: ink, rule: ink },
    band: 48,
    decorate: drawChivaBand,
  },
  family: {
    ...framed,
    palette: { background: teal, title: yellow, text: white, rule: yellow },
    band: 48,
    // Proportions du drapeau colombien : le jaune est deux fois plus large.
    decorate: (ctx) => drawStripes(ctx, [[yellow, 24], [FLAG.blue, 12], [FLAG.red, 12]]),
  },
};

/** `view` : partie de la carte à montrer, en unités de la carte. Par défaut, la carte entière. */
export function drawGiftCard(canvas: HTMLCanvasElement, card: GiftCard, view: Box = { x: 0, y: 0, w: CARD_WIDTH, h: CARD_HEIGHT }): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const scale = canvas.height / view.h;
  ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
  ctx.imageSmoothingQuality = 'high';
  const { palette, frame, band = 0, decorate, drawPhoto } = designs[card.design];
  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  const sky = { x: 0, y: 0, w: CARD_WIDTH, h: SKY_HEIGHT };
  if (card.background) {
    drawCover(ctx, card.background, sky);
  } else {
    ctx.fillStyle = teal;
    ctx.fillRect(sky.x, sky.y, sky.w, sky.h);
  }
  decorate?.(ctx, Boolean(card.photo));
  if (card.logo) ctx.drawImage(card.logo, 56, 44, 250, (card.logo.height / card.logo.width) * 250);
  if (card.photo) drawPhoto(ctx, card.photo, frame, card.photoCrop);
  drawWriting(ctx, card, palette, band);
}
