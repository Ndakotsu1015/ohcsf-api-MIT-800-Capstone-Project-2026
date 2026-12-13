import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type ScanState = 'idle' | 'scanning' | 'done' | 'fail';

/** Animated fingerprint sensor: ridges draw in while scanning, glow on success. */
@Component({
  selector: 'app-fingerprint',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size() * 1.18', '[class]': 'state()' },
  styles: [`
    :host { display: inline-block; position: relative; --c: var(--muted); }
    :host(.scanning) { --c: var(--blue); } :host(.done) { --c: var(--green-600); } :host(.fail) { --c: var(--red); }
    .pad { position: absolute; inset: 0; border-radius: 46% 46% 42% 42%; background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--c) 14%, var(--surface)), var(--surface-2));
      border: 2px solid color-mix(in srgb, var(--c) 35%, var(--border)); overflow: hidden; transition: border-color .3s, background .3s; }
    :host(.done) .pad { animation: pulseRing 1s ease-out; }
    svg { position: absolute; inset: 10% 14%; width: 72%; height: 80%; }
    path { fill: none; stroke: var(--c); stroke-width: 1.6; stroke-linecap: round; opacity: .35; transition: stroke .3s, opacity .3s; }
    :host(.scanning) path { opacity: 1; stroke-dasharray: 160; animation: drawIn 1.3s var(--ease) both; animation-delay: calc(var(--i) * 70ms); --len: 160; }
    :host(.done) path, :host(.fail) path { opacity: 1; }
    .beam { position: absolute; left: 8%; right: 8%; height: 14%; background: linear-gradient(180deg, transparent, color-mix(in srgb, var(--c) 45%, transparent), transparent);
      animation: scanline 1.4s ease-in-out infinite; display: none; }
    :host(.scanning) .beam { display: block; }
    .mark { position: absolute; right: -6px; bottom: -6px; width: 30%; height: 30%; min-width: 24px; min-height: 24px; border-radius: 50%; display: grid; place-items: center;
      background: var(--c); color: #fff; font-weight: 800; font-size: 12px; box-shadow: 0 6px 16px -6px var(--c); animation: pop .4s var(--ease-spring) both; }
  `],
  template: `
    <div class="pad">
      <svg viewBox="0 0 60 80">
        @for (d of ridges; track $index) { <path [attr.d]="d" [style.--i]="$index" /> }
      </svg>
      <div class="beam"></div>
    </div>
    @if (state() === 'done' && quality() != null) { <span class="mark">{{ quality() }}</span> }
    @if (state() === 'fail') { <span class="mark">✕</span> }
  `,
})
export class FingerprintComponent {
  readonly state = input<ScanState>('idle');
  readonly size = input(80);
  readonly quality = input<number | null>(null);

  /** Concentric whorl ridges. */
  readonly ridges = [
    'M30 40c0-3 2-5 4-5s4 2 4 5-2 8-4 10',
    'M26 40c0-6 3-9 8-9s8 4 8 9c0 6-3 12-7 16',
    'M22 41c0-9 5-14 12-14s12 6 12 14c0 8-3 15-8 21',
    'M18 42c0-12 7-19 16-19s16 8 16 18c0 11-4 20-10 26',
    'M14 44c0-15 9-25 20-25 7 0 13 3 17 9',
    'M54 36c1 3 1 6 1 9 0 13-5 24-12 31',
    'M11 50c-1-3-1-5-1-8 0-17 11-28 24-28 6 0 11 2 15 5',
    'M26 46c0 6-2 12-6 17',
    'M22 48c0 7-2 13-6 18',
    'M18 51c0 6-2 11-5 15',
    'M30 48c0 8-2 15-6 22',
    'M15 16c5-5 12-7 19-7 7 0 13 2 18 7',
  ];
}
