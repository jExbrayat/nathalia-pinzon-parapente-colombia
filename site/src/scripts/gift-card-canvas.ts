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
  /** Photo du client. Sans elle, la carte montre un dessin. */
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
  sky: '#e6f0f5',
  skyStrong: '#c4dbe7',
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
function drawCover(ctx: Ctx, picture: Picture, { x, y, w, h }: Box, focus = 0.5): void {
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
  const step = CARD_WIDTH / (heights.length - 1);
  polygon(ctx, color, [[0, bottom], ...heights.map((y, index) => [index * step, y] as const), [CARD_WIDTH, bottom]]);
}

function drawBalloon(ctx: Ctx, x: number, y: number, radius: number, color: string, [tx, ty]: readonly [number, number]): void {
  ctx.strokeStyle = COLORS.white;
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

const TRICOLOR = [COLORS.yellow, COLORS.yellow, COLORS.yellow, COLORS.blue, COLORS.blue, COLORS.red, COLORS.red];

const painters: Record<GiftDesignId, (ctx: Ctx, card: GiftCard) => void> = {
  classic(ctx, card) {
    const picture = { x: 0, y: 0, w: CARD_WIDTH, h: 740 };
    ctx.fillStyle = COLORS.yellow;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    drawRays(ctx, { x: 0, y: picture.h, w: CARD_WIDTH, h: CARD_HEIGHT - picture.h });
    if (card.photo) {
      drawCover(ctx, card.photo, picture, card.photoFocus);
    } else {
      ctx.fillStyle = COLORS.sky;
      ctx.fillRect(0, 0, CARD_WIDTH, picture.h);
      drawRidge(ctx, '#8fb6cc', picture.h, [560, 500, 530, 440, 490, 420, 480, 520, 470]);
      drawRidge(ctx, COLORS.blue, picture.h, [600, 640, 570, 610, 650, 600, 540, 590, 560]);
      // La mesa : un plateau, comme Ruitoque.
      drawRidge(ctx, COLORS.deep, picture.h, [650, 655, 660, 690, 712, 700, 716, 690, 705]);
      drawTandem(ctx, 520, 84, 620, TRICOLOR, COLORS.night, [COLORS.red, COLORS.yellow]);
    }
    drawTexts(ctx, card, textBox(800), { title: COLORS.night, text: COLORS.night, rule: COLORS.night });
  },
  birthday(ctx, card) {
    // La guirlande pend surtout sur le bandeau bleu, pour ne pas cacher un visage.
    const picture = { x: 0, y: 96, w: CARD_WIDTH, h: 664 };
    ctx.fillStyle = COLORS.deep;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    if (card.photo) {
      drawCover(ctx, card.photo, picture, card.photoFocus);
    } else {
      const knot = [568, 632] as const;
      drawBalloon(ctx, 150, 400, 62, COLORS.red, knot);
      drawBalloon(ctx, 262, 480, 56, COLORS.yellow, knot);
      drawBalloon(ctx, 128, 556, 50, COLORS.skyStrong, knot);
      drawTandem(ctx, 610, 150, 590, [COLORS.yellow, COLORS.red, COLORS.yellow, COLORS.white, COLORS.yellow, COLORS.red, COLORS.yellow], COLORS.white, [COLORS.yellow, COLORS.red]);
    }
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
    if (card.photo) {
      drawCover(ctx, card.photo, heart, card.photoFocus);
    } else {
      ctx.fillStyle = COLORS.red;
      ctx.fillRect(heart.x, heart.y, heart.w, heart.h);
      const { white, blush } = COLORS;
      drawTandem(ctx, CARD_WIDTH / 2, 196, 500, [white, blush, white, blush, white, blush, white], white, [COLORS.yellow, blush]);
    }
    ctx.restore();
    drawTexts(ctx, card, textBox(794), { title: COLORS.red, text: COLORS.night, rule: COLORS.red }, 'center');
  },
  friend(ctx, card) {
    ctx.fillStyle = COLORS.paper;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    const band = card.photo ? 560 : 640;
    ctx.fillStyle = COLORS.blue;
    ctx.fillRect(0, 0, CARD_WIDTH, band);
    if (!card.photo) {
      // Deux parceros, deux voiles.
      drawRidge(ctx, COLORS.deep, band, [560, 520, 548, 490, 530, 570, 540, 500, 535]);
      const wings = [
        { x: 330, y: 70, width: 480, colors: [COLORS.yellow, COLORS.red, COLORS.yellow, COLORS.red, COLORS.yellow], helmet: COLORS.yellow },
        { x: 800, y: 210, width: 380, colors: [COLORS.white, COLORS.yellow, COLORS.white, COLORS.yellow, COLORS.white], helmet: COLORS.red },
      ];
      for (const { x, y, width, colors, helmet } of wings) {
        const [hx, hy] = drawWing(ctx, x, y, width, colors, COLORS.white);
        drawFlyer(ctx, hx, hy, width * 0.22, COLORS.white, helmet);
      }
    }
    drawChivaBand(ctx, band, 90);
    if (card.photo) {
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
      const frame = { x: -print.w / 2 + 26, y: -print.h / 2 + 26, w: print.w - 52, h: print.h - 52 };
      drawCover(ctx, card.photo, frame, card.photoFocus);
      ctx.restore();
    }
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
