import { ChangeDetectionStrategy, Component, effect, inject, input, signal } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import QRCode from 'qrcode';

/**
 * QR code rendered as crisp SVG. High error correction lets a small
 * green-white-green emblem sit in the centre without hurting scanning.
 */
@Component({
  selector: 'app-qr',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.width.px]': 'size()', '[style.height.px]': 'size()', role: 'img', '[attr.aria-label]': '"QR code: " + data()' },
  styles: [`
    :host { display: inline-block; position: relative; }
    .svg { width: 100%; height: 100%; animation: qrIn .6s var(--ease) both; }
    .svg ::ng-deep svg { width: 100%; height: 100%; display: block; }
    .emblem { position: absolute; left: 50%; top: 50%; width: 22%; height: 22%; transform: translate(-50%, -50%); border-radius: 22%;
      background: #fff; padding: 5%; box-shadow: 0 0 0 2px #fff; display: grid; grid-template-columns: 1fr 1fr 1fr; overflow: hidden; }
    .emblem i:nth-child(odd) { background: #008751; } .emblem i:nth-child(2) { background: #fff; outline: 1px solid #e3e9e6; }
    @keyframes qrIn { from { opacity: 0; transform: scale(.85); filter: blur(4px); } to { opacity: 1; transform: none; filter: none; } }
  `],
  template: `
    <div class="svg" [innerHTML]="svg()"></div>
    @if (emblem()) { <div class="emblem"><i></i><i></i><i></i></div> }
  `,
})
export class QrCodeComponent {
  private sanitizer = inject(DomSanitizer);
  readonly data = input.required<string>();
  readonly size = input(140);
  readonly color = input('#00281c');
  readonly emblem = input(true);
  readonly svg = signal<SafeHtml>('');

  constructor() {
    effect(() => {
      const data = this.data();
      const dark = this.color();
      if (!data) return;
      QRCode.toString(data, { type: 'svg', errorCorrectionLevel: 'H', margin: 0, color: { dark, light: '#ffffff00' } })
        .then((s) => this.svg.set(this.sanitizer.bypassSecurityTrustHtml(s)));
    });
  }
}
