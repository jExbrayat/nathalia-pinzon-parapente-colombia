/** Dessine les cartes cadeaux du bandeau, avec le même dessin que la page carte cadeau. */
import { drawGiftCard, loadCardFonts, loadImage, type GiftCard } from './gift-card-canvas';

async function draw(root: HTMLElement): Promise<void> {
  const [logo, background] = await Promise.all([
    loadImage(root.dataset.logo ?? '').catch(() => undefined),
    loadImage(root.dataset.background ?? '').catch(() => undefined),
    loadCardFonts().catch(() => {}),
  ]);
  for (const canvas of root.querySelectorAll('canvas')) {
    drawGiftCard(canvas, { ...(JSON.parse(canvas.dataset.card ?? '{}') as GiftCard), logo, background });
  }
}

for (const root of document.querySelectorAll<HTMLElement>('[data-gift-fan]')) {
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void draw(root);
    },
    { rootMargin: '600px' },
  );
  observer.observe(root);
}
