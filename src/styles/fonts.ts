import {
  Amiri,
  Bebas_Neue,
  Cormorant_Garamond,
  DM_Serif_Display,
  Geist,
  Geist_Mono,
  Great_Vibes,
  IBM_Plex_Sans,
  Instrument_Serif,
  Inter,
  JetBrains_Mono,
  Lora,
  Manrope,
  Noto_Nastaliq_Urdu,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Source_Serif_4,
  Space_Grotesk,
} from "next/font/google";

/* Interface fonts (preloaded). */
export const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
export const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin", "latin-ext"] });
/** Display face for headings across the app. */
export const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin", "latin-ext"], weight: ["500", "600", "700", "800"] });
export const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
});

/*
 * Document fonts used by resume templates and the banner studio.
 * They are not preloaded: the browser only downloads a face when a
 * template or design actually uses it.
 */
export const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext", "cyrillic", "greek"], preload: false });
export const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin", "latin-ext"], preload: false });
export const plexSans = IBM_Plex_Sans({
  variable: "--font-plex-sans",
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  preload: false,
});
export const sourceSerif = Source_Serif_4({ variable: "--font-source-serif", subsets: ["latin", "latin-ext"], style: ["normal", "italic"], preload: false });
export const lora = Lora({ variable: "--font-lora", subsets: ["latin", "latin-ext"], style: ["normal", "italic"], preload: false });
export const playfair = Playfair_Display({ variable: "--font-playfair", subsets: ["latin", "latin-ext"], style: ["normal", "italic"], preload: false });
export const jetbrainsMono = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin", "latin-ext"], preload: false });
export const spaceGrotesk = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin", "latin-ext"], preload: false });
export const bebasNeue = Bebas_Neue({ variable: "--font-bebas", subsets: ["latin", "latin-ext"], weight: "400", preload: false });
export const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin", "latin-ext"], weight: "400", style: ["normal", "italic"], preload: false });

/* Card Studio: script and elegant serifs for invitations, plus Arabic and Urdu (Nastaliq) faces. */
export const greatVibes = Great_Vibes({ variable: "--font-great-vibes", subsets: ["latin", "latin-ext"], weight: "400", preload: false });
export const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"], style: ["normal", "italic"], preload: false });
export const amiri = Amiri({ variable: "--font-amiri", subsets: ["arabic", "latin"], weight: ["400", "700"], preload: false });
export const nastaliq = Noto_Nastaliq_Urdu({ variable: "--font-nastaliq", subsets: ["arabic", "latin"], weight: ["400", "700"], preload: false });

export const fontVariableClasses = [
  geistSans,
  geistMono,
  jakarta,
  instrumentSerif,
  inter,
  manrope,
  plexSans,
  sourceSerif,
  lora,
  playfair,
  jetbrainsMono,
  spaceGrotesk,
  bebasNeue,
  dmSerif,
  greatVibes,
  cormorant,
  amiri,
  nastaliq,
]
  .map((f) => f.variable)
  .join(" ");
