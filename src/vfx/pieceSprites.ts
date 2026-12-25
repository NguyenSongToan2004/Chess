import { Color, PieceSet, PieceType } from '../types/chess';

export type SpriteMap = Record<Color, Record<PieceType, HTMLImageElement>>;
export type DataUriMap = Record<Color, Record<PieceType, string>>;

function makePieceSVG(color: Color, type: PieceType): string {
  const isW = color === 'w';
  const fillTop = isW ? '#ffffff' : '#3a383c';
  const fillBot = isW ? '#e5dccb' : '#141316';
  const stroke = isW ? '#1a1714' : '#f2eadc';
  const detail = isW ? '#29231d' : '#ded4c2';

  const defs = `
    <defs>
      <linearGradient id="pFill" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="${fillTop}"/>
        <stop offset="100%" stop-color="${fillBot}"/>
      </linearGradient>
      <filter id="pShadow" x="-15%" y="-15%" width="130%" height="130%">
        <feDropShadow dx="0" dy="2.5" stdDeviation="2" flood-color="#000" flood-opacity="0.42"/>
      </filter>
    </defs>`;

  let body = '';
  if (type === 'K') {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M50 9 L50 25 M42 16 L58 16" fill="none" stroke="${stroke}" stroke-width="4.4"/>
        <path d="M50 25 C44 25 36 30 36 39 C36 47 41 53 43 58 L57 58 C59 53 64 47 64 39 C64 30 56 25 50 25 Z"/>
        <path d="M36 38 C23 31 16 40 20 51 C23 58 31 61 36 62 L64 62 C69 61 77 58 80 51 C84 40 77 31 64 38"/>
        <path d="M33 62 C33 66 32 70 29 73 L71 73 C68 70 67 66 67 62 Z"/>
        <path d="M23 73 L77 73 C79 73 80 75 80 78 L80 86 C80 88 78 89 75 89 L25 89 C22 89 20 88 20 86 L20 78 C20 75 21 73 23 73 Z"/>
        <path d="M31 67 Q50 63 69 67 M25 81 Q50 77 75 81" fill="none" stroke="${detail}" stroke-width="2.2"/>
      </g>`;
  } else if (type === 'Q') {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 33 L32 58 L35 25 L48 54 L50 20 L52 54 L65 25 L68 58 L82 33 L72 72 L28 72 Z"/>
        <circle cx="17" cy="29" r="4.2"/>
        <circle cx="34" cy="21" r="4.2"/>
        <circle cx="50" cy="16" r="4.6"/>
        <circle cx="66" cy="21" r="4.2"/>
        <circle cx="83" cy="29" r="4.2"/>
        <path d="M24 72 L76 72 C78 72 80 74 80 77 L80 86 C80 88 78 89 75 89 L25 89 C22 89 20 88 20 86 L20 77 C20 74 22 72 24 72 Z"/>
        <path d="M31 64 Q50 60 69 64 M26 80 Q50 76 74 80" fill="none" stroke="${detail}" stroke-width="2.2"/>
      </g>`;
  } else if (type === 'R') {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M25 18 L36 18 L36 27 L44 27 L44 18 L56 18 L56 27 L64 27 L64 18 L75 18 L75 35 L68 41 L68 70 L74 75 L74 80 L26 80 L26 75 L32 70 L32 41 L25 35 Z"/>
        <rect x="20" y="80" width="60" height="9" rx="3.5"/>
        <path d="M26 35 L74 35 M32 41 L68 41 M32 70 L68 70" fill="none" stroke="${detail}" stroke-width="2.2"/>
      </g>`;
  } else if (type === 'B') {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="50" cy="14" r="5"/>
        <path d="M50 20 C35 28 29 44 35 58 C37 62 36 66 32 70 L68 70 C64 66 63 62 65 58 C71 44 65 28 50 20 Z"/>
        <path d="M55 31 L43 44" fill="none" stroke="${detail}" stroke-width="3.4"/>
        <path d="M44 49 L56 49 M50 43 L50 55" fill="none" stroke="${detail}" stroke-width="2.4"/>
        <path d="M27 70 L73 70 L77 77 L23 77 Z"/>
        <path d="M20 77 L80 77 C81 83 78 89 72 89 L28 89 C22 89 19 83 20 77 Z"/>
        <path d="M36 60 Q50 56 64 60" fill="none" stroke="${detail}" stroke-width="2.2"/>
      </g>`;
  } else if (type === 'N') {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M29 73 C31 59 41 51 44 43 C37 45 31 48 25 47 C21 46 19 42 21 38 L29 29 C32 24 36 20 40 18 L43 11 L50 17 C62 18 73 28 75 45 C76 57 72 67 70 73 Z"/>
        <circle cx="38" cy="28" r="2.2" fill="${detail}" stroke="none"/>
        <path d="M24 41 L27 39" fill="none" stroke="${detail}" stroke-width="2.2"/>
        <path d="M55 24 C64 31 67 45 64 64" fill="none" stroke="${detail}" stroke-width="2.6"/>
        <path d="M24 73 L76 73 L79 80 L21 80 Z"/>
        <rect x="19" y="80" width="62" height="9" rx="3.5"/>
      </g>`;
  } else {
    body = `
      <g filter="url(#pShadow)" fill="url(#pFill)" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="50" cy="27" r="13.5"/>
        <path d="M38 40 L62 40 C64 43 62 47 58 48 C60 58 65 67 71 73 L29 73 C35 67 40 58 42 48 C38 47 36 43 38 40 Z"/>
        <path d="M24 73 L76 73 C78 73 80 76 80 79 L80 86 C80 88 78 89 75 89 L25 89 C22 89 20 88 20 86 L20 79 C20 76 22 73 24 73 Z"/>
        <path d="M38 46 L62 46" fill="none" stroke="${detail}" stroke-width="2.2"/>
      </g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${defs}${body}</svg>`;
}

export function createPieceSprites(
  pieceSet: PieceSet = 'classic',
  onReady?: () => void
): { sprites: SpriteMap; uris: DataUriMap } {
  const sprites = { w: {}, b: {} } as SpriteMap;
  const uris = { w: {}, b: {} } as DataUriMap;
  let loaded = 0;

  (['w', 'b'] as Color[]).forEach((c) => {
    (['K', 'Q', 'R', 'B', 'N', 'P'] as PieceType[]).forEach((t) => {
      const svgUri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(makePieceSVG(c, t));
      const uri = pieceSet === 'custom' ? `/pieces/${c}${t}.png?v=4` : svgUri;
      uris[c][t] = uri;
      const img = new Image();
      img.onload = () => {
        loaded++;
        if (onReady && (loaded === 12 || pieceSet === 'custom')) onReady();
      };
      img.onerror = () => {
        if (img.src !== svgUri) {
          uris[c][t] = svgUri;
          img.src = svgUri;
        }
      };
      img.src = uri;
      sprites[c][t] = img;
    });
  });

  return { sprites, uris };
}
