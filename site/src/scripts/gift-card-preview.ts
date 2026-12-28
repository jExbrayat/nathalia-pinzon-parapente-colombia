/** Choix du modèle, photo et aperçu en direct. Tout reste dans le navigateur : la photo n'est envoyée nulle part. */
import type { GiftDesignId } from '@/data/gift-cards';
import { requireElement, setFieldError } from './form-fields';
import { drawGiftCard, loadCardFonts, type GiftCard, type Picture } from './gift-card-canvas';
import type { OrderForm } from './order-form';

/** Une photo de téléphone est réduite à cette taille : bien assez pour la carte, et léger en mémoire. */
const MAX_PHOTO_SIDE = 1600;

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

async function readPhoto(file: File): Promise<Picture> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas;
}

export class GiftCardPreview {
  private readonly form: HTMLFormElement;
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly photoInput: HTMLInputElement;
  private readonly focusInput: HTMLInputElement;
  private readonly message: HTMLTextAreaElement;
  private readonly defaultPhotos = new Map<string, Promise<HTMLImageElement>>();
  private suggestedMessage = '';
  private customPhoto?: Picture;
  private logo?: Picture;
  /** Une photo plus lente à lire ne doit pas remplacer un choix plus récent. */
  private photoRequest = 0;
  private renderRequest = 0;

  constructor(private readonly order: OrderForm) {
    this.form = order.form;
    this.root = requireElement(this.form, '[data-gift-preview]');
    this.canvas = requireElement(this.root, 'canvas');
    this.photoInput = requireElement(this.form, 'input[name="photo"]');
    this.focusInput = requireElement(this.form, '[data-photo-focus]');
    this.message = requireElement(this.form, 'textarea[name="message"]');

    this.suggestMessage();
    this.form.addEventListener('input', () => void this.render());
    this.form.addEventListener('change', ({ target }) => {
      if (!(target instanceof HTMLInputElement)) return;
      if (target.name === 'design') {
        this.suggestMessage();
        void this.render();
      }
      if (target === this.photoInput) void this.changePhoto();
    });
    order.onChange = () => void this.render();
    requireElement(this.form, '[data-photo-remove]').addEventListener('click', () => {
      this.photoInput.value = '';
      this.setPhoto(undefined);
      this.photoInput.focus();
    });
    requireElement(this.root, '[data-gift-download]').addEventListener('click', () => this.download());
    void this.start();
  }

  private get selected(): HTMLInputElement {
    return requireElement(this.form, 'input[name="design"]:checked');
  }
  get design(): GiftDesignId {
    return this.selected.value as GiftDesignId;
  }
  get designLabel(): string {
    return this.selected.dataset.label ?? '';
  }

  private async start(): Promise<void> {
    await Promise.all([
      loadCardFonts().catch(() => {}),
      loadImage(this.root.dataset.logo ?? '').then(
        (logo) => (this.logo = logo),
        () => {},
      ),
    ]);
    await this.render();
    // Les vignettes chargent quatre photos : seulement quand on s'en approche.
    const choices = requireElement(this.form, '[data-designs]');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        for (const input of choices.querySelectorAll<HTMLInputElement>('input')) void this.renderThumbnail(input);
      },
      { rootMargin: '200px' },
    );
    observer.observe(choices);
  }

  private defaultPhoto(input: HTMLInputElement): Promise<Picture | undefined> {
    const src = input.dataset.photo ?? '';
    const photo = this.defaultPhotos.get(src) ?? loadImage(src);
    this.defaultPhotos.set(src, photo);
    return photo.catch(() => undefined);
  }

  /** Change le message proposé, sauf si le client a écrit le sien. */
  private suggestMessage(): void {
    const suggestion = this.selected.dataset.message ?? '';
    if (this.message.value === this.suggestedMessage) this.message.value = suggestion;
    this.suggestedMessage = suggestion;
  }

  private card(input: HTMLInputElement, photo: Picture | undefined): GiftCard {
    const { dataset } = this.root;
    const { seats, offerLabel } = this.order;
    const recipient = this.order.value('recipient') || dataset.recipientPlaceholder;
    const sender = this.order.value('name');
    return {
      design: input.value as GiftDesignId,
      title: input.dataset.title ?? '',
      recipient: `${dataset.to} ${recipient}`,
      sender: sender && `${dataset.from} ${sender}`,
      message: this.order.value('message'),
      flight: `${offerLabel} · ${seats} ${seats === 1 ? dataset.flight : dataset.flights}`,
      validity: dataset.validity ?? '',
      photo,
      logo: this.logo,
    };
  }

  private async render(): Promise<void> {
    const request = ++this.renderRequest;
    const input = this.selected;
    const photo = this.customPhoto ?? (await this.defaultPhoto(input));
    if (request !== this.renderRequest) return;
    const card = this.card(input, photo);
    if (this.customPhoto) card.photoFocus = this.focusInput.valueAsNumber / 100;
    drawGiftCard(this.canvas, card);
    const { title, recipient, message, sender, flight } = card;
    this.canvas.setAttribute('aria-label', [title, recipient, message, sender, flight].filter(Boolean).join('. '));
  }

  private async renderThumbnail(input: HTMLInputElement): Promise<void> {
    const canvas = input.parentElement?.querySelector('canvas');
    const photo = await this.defaultPhoto(input);
    if (canvas) drawGiftCard(canvas, { ...this.card(input, photo), message: input.dataset.message ?? '', sender: '' });
  }

  private async changePhoto(): Promise<void> {
    const file = this.photoInput.files?.[0];
    // Sélecteur fermé sans choisir : on garde la photo en place.
    if (!file) return;
    const request = ++this.photoRequest;
    try {
      const photo = await readPhoto(file);
      if (request === this.photoRequest) this.setPhoto(photo);
    } catch {
      if (request !== this.photoRequest) return;
      this.photoInput.value = '';
      this.setPhoto(undefined);
      setFieldError(this.form, 'photo', this.order.messages.photo);
    }
  }

  private setPhoto(photo: Picture | undefined): void {
    this.photoRequest++;
    this.customPhoto = photo;
    // En hauteur, les visages sont plutôt vers le haut ; en largeur, au centre.
    if (photo) this.focusInput.value = photo.height > photo.width ? '20' : '50';
    setFieldError(this.form, 'photo', '');
    for (const element of this.form.querySelectorAll<HTMLElement>('[data-photo-remove], [data-photo-move]')) {
      element.hidden = !photo;
    }
    const label = requireElement<HTMLElement>(this.form, '[data-photo-label]');
    label.textContent = (photo ? label.dataset.change : label.dataset.add) ?? '';
    void this.render();
  }

  private download(): void {
    this.canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = this.root.dataset.filename ?? 'parapente-colombia.jpg';
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
      },
      'image/jpeg',
      0.92,
    );
  }
}
