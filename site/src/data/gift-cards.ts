/** Modèles de carte cadeau : textes. Le dessin est dans src/scripts/gift-card-canvas.ts. */
import type { Localized } from '@/i18n/locales';

export type GiftDesignId = 'classic' | 'birthday' | 'love' | 'friend' | 'family';

export interface GiftDesign {
  id: GiftDesignId;
  /** Nom dans le formulaire. */
  name: Localized<string>;
  /** Titre imprimé sur la carte. */
  title: Localized<string>;
  /** Message proposé, modifiable par le client. */
  message: Localized<string>;
}

export const giftDesigns: readonly GiftDesign[] = [
  {
    id: 'classic',
    name: { es: 'Clásica', en: 'Classic' },
    title: { es: '¡Te regalo el cielo!', en: 'I’m giving you the sky!' },
    message: {
      es: 'Un vuelo en parapente sobre Ruitoque. Tú solo elige el día.',
      en: 'A paragliding flight over Ruitoque. All you have to do is pick the day.',
    },
  },
  {
    id: 'birthday',
    name: { es: 'Cumpleaños', en: 'Birthday' },
    title: { es: '¡Feliz cumpleaños!', en: 'Happy birthday!' },
    message: {
      es: 'Este año lo celebras volando. ¡Que lo disfrutes!',
      en: 'This year, you celebrate in the air. Enjoy every second!',
    },
  },
  {
    id: 'love',
    name: { es: 'Para la novia o el novio', en: 'For my love' },
    title: { es: 'Contigo, hasta las nubes', en: 'With you, up to the clouds' },
    message: {
      es: 'Mi amor, contigo ya vivo en las nubes. Ahora te toca verlas de cerca.',
      en: 'My love, you already have my head in the clouds. Now go and see them up close.',
    },
  },
  {
    id: 'friend',
    name: { es: 'Para el parcero o la parcera', en: 'For a good friend' },
    title: { es: '¡Parce, a volar se dijo!', en: 'Parce, time to fly!' },
    message: {
      es: 'Nada de excusas, parce: el vuelo va por mi cuenta. ¡Hágale sin miedo!',
      en: 'No excuses, parce: this flight is on me. Just go for it!',
    },
  },
  {
    id: 'family',
    name: { es: 'Para la familia', en: 'For the family' },
    title: { es: '¡La familia también vuela!', en: 'Family flies too!' },
    message: {
      es: 'Siempre nos cuidas desde la tierra. Hoy te toca a ti volar.',
      en: 'You’ve always looked after us from the ground. Now it’s your turn to fly.',
    },
  },
];
