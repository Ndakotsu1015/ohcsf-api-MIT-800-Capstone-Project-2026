import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

/**
 * Staff portrait. Uses the uploaded passport photo when available; otherwise renders a
 * deterministic illustrated portrait (skin tone, hairstyle / gele / cap / hijab, attire colours)
 * so every officer has a distinct, recognisable face without using real people's images.
 */
const SKIN = ['#8d5524', '#7a4419', '#a0662f', '#6b3a17', '#5a3214', '#b07843', '#94582a', '#4e2a12'];
const HAIR = ['#141010', '#1f1714', '#2b1d15', '#0d0b0a'];
const BG = [['#d7f5e8', '#a7e8cb'], ['#fbf1cc', '#f2db86'], ['#dbe8ff', '#b3cdfb'], ['#f3e1ff', '#dcb9f7'], ['#ffe3d6', '#ffc2a6'], ['#d4f1f1', '#9fdcdc']];
const ATTIRE = ['#008751', '#00543a', '#c8a415', '#2f80ed', '#8b5cf6', '#d9480f', '#0f766e', '#be185d', '#1e3a8a', '#7c2d12', '#4d7c0f', '#334155'];
const GELE = ['#c8a415', '#d9480f', '#be185d', '#7c3aed', '#008751', '#0ea5e9', '#e11d48', '#a16207'];

function hash(n: number): () => number {
  let s = (n * 2654435761) >>> 0;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 10000) / 10000; };
}
const pick = <T,>(r: () => number, a: T[]) => a[Math.floor(r() * a.length)];

export function portraitSvg(seed: number, gender: string): string {
  const r = hash(seed + 7);
  const skin = pick(r, SKIN), hair = pick(r, HAIR), [bg1, bg2] = pick(r, BG), attire = pick(r, ATTIRE), accent = pick(r, ATTIRE);
  const female = gender === 'Female';
  const style = Math.floor(r() * 4);
  const glasses = r() < 0.18;
  const id = `p${seed}`;
  let back = '', top = '', clothes = '';

  // Shoulders / attire
  clothes = `<path d="M8 64c1-12 10-17 24-17s23 5 24 17z" fill="${attire}"/>`;
  if (female) {
    clothes += `<path d="M24 48c2 4 5 6 8 6s6-2 8-6" fill="none" stroke="${accent}" stroke-width="2.4"/>`;
  } else if (r() < 0.5) {
    // agbada / kaftan neckline embroidery
    clothes += `<path d="M26 47l6 9 6-9" fill="none" stroke="${accent}" stroke-width="2"/><path d="M32 56v8" stroke="${accent}" stroke-width="1.6"/>`;
  } else {
    // shirt & tie
    clothes += `<path d="M26 47l6 6 6-6" fill="#fff"/><path d="M31 53h2l1 11h-4z" fill="${accent}"/>`;
  }

  if (female) {
    if (style === 0) { // gele (head tie)
      const g = pick(r, GELE);
      top = `<path d="M14 25c0-10 8-17 18-17s18 7 18 17c-4-3-10-4-18-4s-14 1-18 4z" fill="${g}"/>
             <path d="M16 20c6-8 26-8 32 0" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="2"/>
             <path d="M44 14c6-2 9 2 8 6-3-2-6-2-8-1z" fill="${g}"/><path d="M20 15c-6-2-9 2-8 6 3-2 6-2 8-1z" fill="${g}"/>`;
    } else if (style === 1) { // braids / long hair
      back = `<path d="M15 30c0-12 7-20 17-20s17 8 17 20v18c-3 2-6 2-8 0V30H23v18c-2 2-5 2-8 0z" fill="${hair}"/>`;
      top = `<path d="M18 27c1-9 7-14 14-14s13 5 14 14c-5-4-9-5-14-5s-9 1-14 5z" fill="${hair}"/>`;
    } else if (style === 2) { // hijab
      back = `<path d="M13 34c0-14 8-24 19-24s19 10 19 24v14H13z" fill="${pick(r, ATTIRE)}"/>`;
      top = `<path d="M18 30c0-9 6-15 14-15s14 6 14 15" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="1.5"/>`;
    } else { // afro puff
      back = `<circle cx="32" cy="22" r="15" fill="${hair}"/><circle cx="32" cy="7" r="6" fill="${hair}"/>`;
    }
  } else {
    if (style === 0) { // fila (cap)
      const cap = pick(r, ATTIRE);
      top = `<path d="M18 22c0-8 6-13 14-13s14 5 14 13c-4-2-9-3-14-3s-10 1-14 3z" fill="${cap}"/><path d="M20 19c4-1 8-2 12-2" stroke="rgba(255,255,255,.4)" stroke-width="1.5" fill="none"/>`;
    } else if (style === 1) { // low cut
      top = `<path d="M19 25c0-9 6-13 13-13s13 4 13 13c-3-3-7-4-13-4s-10 1-13 4z" fill="${hair}"/>`;
    } else if (style === 2) { // kufi
      top = `<path d="M20 20c1-6 6-9 12-9s11 3 12 9z" fill="#f5f5f4"/><path d="M21 17h22" stroke="${accent}" stroke-width="1.4"/>`;
    } else { // bald / clean
      top = `<path d="M21 18c3-4 7-5 11-5" stroke="rgba(255,255,255,.18)" stroke-width="2" fill="none"/>`;
    }
  }

  const beard = !female && r() < 0.3 ? `<path d="M22 34c1 8 5 12 10 12s9-4 10-12c-2 3-6 5-10 5s-8-2-10-5z" fill="${hair}" opacity=".85"/>` : '';
  const earrings = female && style !== 2 ? `<circle cx="19.5" cy="35" r="1.6" fill="#e0bb2d"/><circle cx="44.5" cy="35" r="1.6" fill="#e0bb2d"/>` : '';
  const specs = glasses ? `<g fill="none" stroke="#1f2937" stroke-width="1.3"><rect x="23" y="27.5" width="7" height="5" rx="2"/><rect x="34" y="27.5" width="7" height="5" rx="2"/><path d="M30 30h4"/></g>` : '';

  return `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient>
    <clipPath id="${id}c"><circle cx="32" cy="32" r="32"/></clipPath></defs>
    <g clip-path="url(#${id}c)">
      <rect width="64" height="64" fill="url(#${id})"/>
      ${back}
      <rect x="27" y="38" width="10" height="10" rx="3" fill="${skin}"/>
      ${clothes}
      <ellipse cx="19.5" cy="31" rx="2.6" ry="3.4" fill="${skin}"/><ellipse cx="44.5" cy="31" rx="2.6" ry="3.4" fill="${skin}"/>
      <ellipse cx="32" cy="29" rx="12.5" ry="14" fill="${skin}"/>
      ${beard}${top}
      <circle cx="27" cy="30" r="1.5" fill="#1b120d"/><circle cx="37" cy="30" r="1.5" fill="#1b120d"/>
      <path d="M26 26.2c1-.8 2.4-.9 3.4-.3M34.6 25.9c1-.6 2.4-.5 3.4.3" stroke="#1b120d" stroke-width="1" fill="none" stroke-linecap="round"/>
      <path d="M31.2 33.5c.5.4 1.1.4 1.6 0" stroke="rgba(0,0,0,.35)" stroke-width="1" fill="none" stroke-linecap="round"/>
      <path d="M28.5 37c2 1.8 5 1.8 7 0" stroke="#3b1f12" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      ${specs}${earrings}
    </g></svg>`;
}

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'avatar', '[style.width.px]': 'size()', '[style.height.px]': 'size()' },
  styles: [`
    :host { display: inline-block; flex: none; border-radius: 50%; overflow: hidden; position: relative;
      box-shadow: 0 0 0 2px var(--surface), 0 2px 8px rgba(0,0,0,.12); background: var(--surface-2); }
    img, .svg { width: 100%; height: 100%; object-fit: cover; display: block; }
    .svg ::ng-deep svg { width: 100%; height: 100%; display: block; }
    .ring { position: absolute; inset: 0; border-radius: 50%; box-shadow: inset 0 0 0 2px var(--green-500); }
  `],
  template: `
    @if (photo() && !failed()) {
      <img [src]="photo()" [alt]="alt()" loading="lazy" (error)="failed.set(true)" />
    } @else {
      <div class="svg" [innerHTML]="portrait()" role="img" [attr.aria-label]="alt()"></div>
    }
    @if (ring()) { <span class="ring"></span> }
  `,
})
export class AvatarComponent {
  private sanitizer = inject(DomSanitizer);
  readonly seed = input<number>(1);
  readonly gender = input<string>('Male');
  readonly photo = input<string | null | undefined>(null);
  readonly size = input(40);
  readonly alt = input('Staff photo');
  readonly ring = input(false);
  readonly failed = signal(false);
  readonly portrait = computed(() => this.sanitizer.bypassSecurityTrustHtml(portraitSvg(this.seed(), this.gender())));
}
