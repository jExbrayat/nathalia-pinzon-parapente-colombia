/**
 * Dessine la carte cadeau dans un canvas. L'aperçu, les vignettes et l'image téléchargée
 * passent par cette seule fonction : le client reçoit exactement ce qu'il voit.
 */
import type { GiftDesignId } from '@/data/gift-cards';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

export type Picture = HTMLImageElement | ImageBitmap | HTMLCanvasElement;
export interface GiftCard {
  design: GiftDesignId;
  title: string;
  /** Déjà formaté : « Para Laura ». */
  recipient: string;
  sender: string;
  message: string;
  flight: string;
  validity: string;
  photo?: Picture;
  /** Partie visible quand la photo déborde du cadre, de 0 (haut ou gauche) à 1. Réglable par le client. */
  photoFocus?: number;
  logo?: Picture;
}

const DISPLAY = '"Fraunces Variable", Georgia, serif';
const BODY = '"Hanken Grotesk Variable", system-ui, sans-serif';
const COLORS = {
  yellow: '#ffcb1f',
  yellowStrong: '#f0b800',
  red: '#cf2a1e',
  blue: '#1a5f92',
  deep: '#103a57',
  night: '#0a2739',
  white: '#fff',
  paper: '#fffaf0',
  blush: '#f9e3dd',
};

/** À attendre avant de dessiner : un canvas ne redessine pas quand une police arrive. */
export const loadCardFonts = (): Promise<unknown> =>
  Promise.all([document.fonts.load(`600 80px ${DISPLAY}`), document.fonts.load(`500 40px ${BODY}`)]);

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

/** Remplit la boîte sans déformer. La photo ne déborde que dans un sens : un seul réglage suffit. */
function drawCover(ctx: Ctx, picture: Picture, { x, y, w, h }: Box, focus: number): void {
  const scale = Math.max(w / picture.width, h / picture.height);
  const [sw, sh] = [w / scale, h / scale];
  ctx.drawImage(picture, (picture.width - sw) * focus, (picture.height - sh) * focus, sw, sh, x, y, w, h);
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
function drawText(ctx: Ctx, text: string, box: Box, style: TextStyle, align: 'left' | 'center' = 'left'): number {
  if (!text) return box.y;
  let { size } = style;
  let lines: string[] = [];
  for (; ; size -= 2) {
    ctx.font = `${style.weight} ${size}px ${style.family}`;
    lines = wrap(ctx, text, box.w);
    if (lines.length * size * style.leading <= box.h || size <= style.minSize) break;
  }
  const step = size * style.leading;
  lines = lines.slice(0, Math.max(1, Math.floor(box.h / step)));
  ctx.fillStyle = style.color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  lines.forEach((line, index) => {
    ctx.fillText(line, align === 'center' ? box.x + box.w / 2 : box.x, box.y + index * step + size * 0.85);
  });
  return box.y + lines.length * step;
}

interface Palette {
  title: string;
  text: string;
  rule: string;
}

/** Titre, destinataire, message, puis vol et logo calés en bas. Commun à tous les modèles. */
function drawTexts(ctx: Ctx, card: GiftCard, box: Box, palette: Palette, align: 'left' | 'center' = 'left'): void {
  const bottom = box.y + box.h;
  const footer = bottom - 116;
  const display = { weight: 600, family: DISPLAY, leading: 1.1 };
  const body = { weight: 500, family: BODY, leading: 1.35, color: palette.text };

  let y = drawText(ctx, card.title, { ...box, h: 90 }, { ...display, size: 78, minSize: 44, color: palette.title }, align);
  y = drawText(ctx, card.recipient, { ...box, y: y + 12, h: 62 }, { ...display, size: 52, minSize: 28, color: palette.text }, align);
  const senderHeight = card.sender ? 50 : 0;
  y = drawText(
    ctx,
    card.message,
    { ...box, y: y + 18, h: footer - 24 - senderHeight - (y + 18) },
    { ...body, size: 40, minSize: 22 },
    align,
  );
  drawText(ctx, card.sender, { ...box, y: y + 4, h: senderHeight }, { ...body, weight: 700, size: 34, minSize: 22 }, align);

  ctx.fillStyle = palette.rule;
  ctx.fillRect(box.x, footer, box.w, 2);
  const logoHeight = 92;
  const logoWidth = card.logo ? (card.logo.width / card.logo.height) * logoHeight : 0;
  if (card.logo) ctx.drawImage(card.logo, box.x + box.w - logoWidth, footer + 24, logoWidth, logoHeight);
  const left = { ...box, w: box.w - logoWidth - 32 };
  drawText(ctx, card.flight, { ...left, y: footer + 28, h: 50 }, { ...body, weight: 700, size: 36, minSize: 24 });
  drawText(ctx, card.validity, { ...left, y: footer + 80, h: 34 }, { ...body, size: 24, minSize: 18 });
}

function polygon(ctx: Ctx, color: string, points: readonly (readonly [number, number])[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], index) => (index ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

/** Rayons de soleil en points, repris du logo. */
function drawRays(ctx: Ctx, { x, y, w, h }: Box): void {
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
  ctx.fillStyle = COLORS.yellowStrong;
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
  const colors = [COLORS.yellow, COLORS.white, COLORS.red, COLORS.yellow, COLORS.blue];
  const height = (x: number) => y + sag * (1 - ((x - CARD_WIDTH / 2) / (CARD_WIDTH / 2)) ** 2);
  const width = 88;
  for (let index = -1; index * 108 < CARD_WIDTH + 108; index++) {
    const x = index * 108 + offset;
    const [a, b] = [height(x), height(x + width)];
    polygon(ctx, colors[(index + 5) % colors.length] ?? COLORS.yellow, [
      [x, a],
      [x + width, b],
      [x + width / 2, (a + b) / 2 + 108],
    ]);
  }
  ctx.strokeStyle = COLORS.white;
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x <= CARD_WIDTH; x += 20) ctx.lineTo(x, height(x));
  ctx.stroke();
}

/** Frise géométrique peinte, comme sur les chivas. */
function drawChivaBand(ctx: Ctx, y: number, height: number): void {
  ctx.fillStyle = COLORS.red;
  ctx.fillRect(0, y, CARD_WIDTH, height);
  const step = 90;
  const middle = y + height / 2;
  for (let x = 0; x < CARD_WIDTH; x += step) {
    const diamond = (half: number, color: string) =>
      polygon(ctx, color, [
        [x + step / 2, middle - (half * height) / step],
        [x + step / 2 + half, middle],
        [x + step / 2, middle + (half * height) / step],
        [x + step / 2 - half, middle],
      ]);
    diamond(45, COLORS.yellow);
    diamond(28, COLORS.blue);
    diamond(12, COLORS.white);
  }
  ctx.fillStyle = COLORS.night;
  ctx.fillRect(0, y - 6, CARD_WIDTH, 6);
  ctx.fillRect(0, y + height, CARD_WIDTH, 6);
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

const MARGIN = 72;
const textBox = (y: number, bottom = 60): Box => ({
  x: MARGIN,
  y,
  w: CARD_WIDTH - MARGIN * 2,
  h: CARD_HEIGHT - bottom - y,
});

const painters: Record<GiftDesignId, (ctx: Ctx, card: GiftCard) => void> = {
  classic(ctx, card) {
    const photo = { x: 0, y: 0, w: CARD_WIDTH, h: 740 };
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    drawRays(ctx, { x: 0, y: photo.h, w: CARD_WIDTH, h: CARD_HEIGHT - photo.h });
    if (card.photo) drawCover(ctx, card.photo, photo, card.photoFocus ?? 0.6);
    drawTexts(ctx, card, textBox(800), { title: COLORS.night, text: COLORS.night, rule: COLORS.night });
  },
  birthday(ctx, card) {
    // La guirlande pend surtout sur le bandeau bleu, pour ne pas cacher un visage.
    const photo = { x: 0, y: 96, w: CARD_WIDTH, h: 664 };
    ctx.fillStyle = COLORS.deep;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    if (card.photo) drawCover(ctx, card.photo, photo, card.photoFocus ?? 0.4);
    drawBunting(ctx, -6, 40, 10);
    drawTexts(ctx, card, textBox(796), { title: COLORS.yellow, text: COLORS.white, rule: 'rgb(255 255 255 / 0.4)' });
  },
  love(ctx, card) {
    ctx.fillStyle = COLORS.blush;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    const heart = { x: 140, y: 48, w: 800, h: 700 };
    ctx.save();
    heartPath(ctx, heart);
    ctx.lineWidth = 28;
    ctx.strokeStyle = COLORS.red;
    ctx.stroke();
    ctx.clip();
    if (card.photo) drawCover(ctx, card.photo, heart, card.photoFocus ?? 0.25);
    ctx.restore();
    drawTexts(ctx, card, textBox(794), { title: COLORS.red, text: COLORS.night, rule: COLORS.red }, 'center');
  },
  friend(ctx, card) {
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    ctx.fillStyle = COLORS.blue;
    ctx.fillRect(0, 0, CARD_WIDTH, 560);
    drawChivaBand(ctx, 560, 90);
    // Photo collée de travers, comme un tirage papier.
    const print = { w: 760, h: 670 };
    ctx.save();
    ctx.translate(CARD_WIDTH / 2, 392);
    ctx.rotate(-0.045);
    ctx.shadowColor = 'rgb(10 39 57 / 0.35)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = COLORS.white;
    ctx.fillRect(-print.w / 2, -print.h / 2, print.w, print.h);
    ctx.shadowColor = 'transparent';
    if (card.photo) {
      const frame = { x: -print.w / 2 + 26, y: -print.h / 2 + 26, w: print.w - 52, h: print.h - 52 };
      drawCover(ctx, card.photo, frame, card.photoFocus ?? 0.35);
    }
    ctx.restore();
    drawTexts(ctx, card, textBox(794), { title: COLORS.red, text: COLORS.night, rule: COLORS.night });
  },
};

export function drawGiftCard(canvas: HTMLCanvasElement, card: GiftCard): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(canvas.width / CARD_WIDTH, 0, 0, canvas.height / CARD_HEIGHT, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  painters[card.design](ctx, card);
}
