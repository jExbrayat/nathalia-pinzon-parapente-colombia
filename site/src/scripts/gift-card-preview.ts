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
  private readonly dialog: HTMLDialogElement;
  private readonly largeCanvas: HTMLCanvasElement;
  private readonly photoInput: HTMLInputElement;
  private readonly focusInput: HTMLInputElement;
  private readonly message: HTMLTextAreaElement;
  private suggestedMessage = '';
  private customPhoto?: Picture;
  private logo?: Picture;
  /** Une photo plus lente à lire ne doit pas remplacer un choix plus récent. */
  private photoRequest = 0;

  constructor(private readonly order: OrderForm) {
    this.form = order.form;
    this.root = requireElement(this.form, '[data-gift-preview]');
    this.canvas = requireElement(this.root, 'canvas');
    this.dialog = requireElement(this.root, 'dialog');
    this.largeCanvas = requireElement(this.dialog, 'canvas');
    this.photoInput = requireElement(this.form, 'input[name="photo"]');
    this.focusInput = requireElement(this.form, '[data-photo-focus]');
    this.message = requireElement(this.form, 'textarea[name="message"]');

    this.suggestMessage();
    this.form.addEventListener('input', () => this.render());
    this.form.addEventListener('change', ({ target }) => {
      if (!(target instanceof HTMLInputElement)) return;
      if (target.name === 'design') {
        this.suggestMessage();
        this.render();
      }
      if (target === this.photoInput) void this.changePhoto();
    });
    order.onChange = () => this.render();
    requireElement(this.form, '[data-photo-remove]').addEventListener('click', () => {
      this.photoInput.value = '';
      this.setPhoto(undefined);
      this.photoInput.focus();
    });
    for (const button of this.root.querySelectorAll('[data-gift-download]')) {
      button.addEventListener('click', () => this.download());
    }
    for (const button of this.root.querySelectorAll('[data-gift-enlarge]')) {
      button.addEventListener('click', () => {
        this.dialog.showModal();
        this.render();
      });
    }
    requireElement(this.dialog, '[data-gift-close]').addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', ({ target }) => {
      if (target === this.dialog) this.dialog.close();
    });
    this.followKeyboard();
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
    this.render();
    for (const input of this.form.querySelectorAll<HTMLInputElement>('input[name="design"]')) this.renderThumbnail(input);
  }

  /** Sur téléphone, le clavier recouvre le bas de l'écran : le bandeau remonte juste au-dessus. */
  private followKeyboard(): void {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      // Page zoomée au doigt : on laisse le bandeau en place.
      const hidden = viewport.scale > 1.05 ? 0 : window.innerHeight - viewport.height - viewport.offsetTop;
      const open = hidden > 120;
      const opening = open && !this.root.hasAttribute('data-keyboard');
      this.root.toggleAttribute('data-keyboard', open);
      this.root.style.bottom = open ? `${Math.round(hidden)}px` : '';
      if (!opening || !document.activeElement) return;
      const covered = document.activeElement.getBoundingClientRect().bottom + 16 - this.root.getBoundingClientRect().top;
      if (covered > 0) window.scrollBy(0, covered);
    };
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
  }

  /** Change le message proposé, sauf si le client a écrit le sien. */
  private suggestMessage(): void {
    const suggestion = this.selected.dataset.message ?? '';
    if (this.message.value === this.suggestedMessage) this.message.value = suggestion;
    this.suggestedMessage = suggestion;
  }

  private card(input: HTMLInputElement): GiftCard {
    const { dataset } = this.root;
    const { seats, offerLabel } = this.order;
    const recipient = this.order.value('recipient');
    const sender = this.order.value('name');
    return {
      design: input.value as GiftDesignId,
      title: input.dataset.title ?? '',
      recipientLabel: dataset.to ?? '',
      recipient,
      senderLabel: dataset.from ?? '',
      sender,
      message: this.order.value('message'),
      flight: `${offerLabel} · ${seats} ${seats === 1 ? dataset.flight : dataset.flights}`,
      validity: dataset.validity ?? '',
      logo: this.logo,
    };
  }

  private render(): void {
    this.paint(this.canvas);
    if (this.dialog.open) this.paint(this.largeCanvas);
  }

  private paint(canvas: HTMLCanvasElement): void {
    const card = this.card(this.selected);
    card.photo = this.customPhoto;
    card.photoFocus = this.focusInput.valueAsNumber / 100;
    drawGiftCard(canvas, card);
    const { title, message, flight } = card;
    const recipient = card.recipient && `${card.recipientLabel} ${card.recipient}`;
    const sender = card.sender && `${card.senderLabel} ${card.sender}`;
    canvas.setAttribute('aria-label', [title, message, recipient, sender, flight].filter(Boolean).join('. '));
  }

  private renderThumbnail(input: HTMLInputElement): void {
    const canvas = input.parentElement?.querySelector('canvas');
    if (canvas) drawGiftCard(canvas, { ...this.card(input), message: input.dataset.message ?? '', sender: '' });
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
    this.render();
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
