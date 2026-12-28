import { site } from '@/config/site';
import type { PhotoId } from '@/data/photos';
import type { Localized } from '@/i18n/locales';

export interface TeamMember {
  name: string;
  role: Localized<string>;
  text: Localized<string>;
  /** Sin foto, el miembro se muestra solo con texto. */
  photo?: PhotoId;
  social?: readonly { icon: 'instagram' | 'facebook' | 'youtube' | 'nathalia'; url: string; label: Localized<string> }[];
  /** También aparece en la página de inicio. */
  onHome?: boolean;
}

const { founder } = site;

/** Para añadir un piloto: un objeto más aquí, y su foto en `photos.ts`. */
export const team: readonly TeamMember[] = [
  {
    name: founder.name,
    photo: 'teamNathalia',
    onHome: true,
    role: {
      es: 'Fundadora, piloto e instructora profesional',
      en: 'Founder, pilot and professional instructor',
    },
    text: {
      es: 'Medalla de bronce mundial por equipos en parapente de precisión con la Selección Colombia, en Serbia 2019.',
      en: 'World team bronze medalist in accuracy paragliding with the Colombian national team, Serbia 2019.',
    },
    social: [
      { icon: 'instagram', url: founder.instagram.url, label: { es: founder.instagram.label, en: founder.instagram.label } },
      { icon: 'nathalia', url: founder.website, label: { es: 'Su blog', en: 'Her blog' } },
    ],
  },
  {
    name: 'César Toro',
    role: { es: 'Técnico profesional del taller', en: 'Professional workshop technician' },
    text: {
      es: 'Revisa y repara parapentes en nuestro taller, y te recibe en el parque.',
      en: 'Inspects and repairs paragliders in our workshop, and welcomes you at the park.',
    },
  },
];
