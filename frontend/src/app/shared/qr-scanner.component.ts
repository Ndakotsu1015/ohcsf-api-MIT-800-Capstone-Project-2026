import { afterNextRender, ChangeDetectionStrategy, Component, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import jsQR from 'jsqr';
import { IconComponent } from './icon.component';

type Mode = 'camera' | 'denied' | 'unsupported' | 'starting';

/**
 * Live QR scanner (camera + jsQR) with an animated viewfinder.
 * Falls back to decoding an uploaded photo of the QR, or typing the reference.
 */
@Component({
  selector: 'app-qr-scanner',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; }
    .viewport { position: relative; aspect-ratio: 4 / 3; border-radius: 20px; overflow: hidden; background: radial-gradient(circle at 50% 40%, #0d3a2b, #00140d); isolation: isolate; }
    video { width: 100%; height: 100%; object-fit: cover; display: block; transform: scaleX(var(--flip, 1)); }
    .frame { position: absolute; inset: 14% 22%; border-radius: 18px; z-index: 2; box-shadow: 0 0 0 100vmax rgba(0, 20, 13, .52); transition: box-shadow .3s; }
    .frame i { position: absolute; width: 34px; height: 34px; border: 4px solid var(--gold-400); transition: border-color .3s, transform .3s var(--ease-spring); }
    .frame i:nth-child(1) { left: -2px; top: -2px; border-right: 0; border-bottom: 0; border-radius: 16px 0 0 0; }
    .frame i:nth-child(2) { right: -2px; top: -2px; border-left: 0; border-bottom: 0; border-radius: 0 16px 0 0; }
    .frame i:nth-child(3) { left: -2px; bottom: -2px; border-right: 0; border-top: 0; border-radius: 0 0 0 16px; }
    .frame i:nth-child(4) { right: -2px; bottom: -2px; border-left: 0; border-top: 0; border-radius: 0 0 16px 0; }
    .frame .laser { position: absolute; left: 6%; right: 6%; height: 3px; border-radius: 3px; background: linear-gradient(90deg, transparent, #4ade80, transparent);
      box-shadow: 0 0 18px 4px rgba(74, 222, 128, .55); animation: scanline 2.4s ease-in-out infinite; }
    .hit .frame i { border-color: #4ade80; transform: scale(1.08); }
    .hit .frame { box-shadow: 0 0 0 100vmax rgba(0, 80, 50, .6); }
    .hit .laser { display: none; }
    .badge-live { position: absolute; left: 14px; top: 14px; z-index: 3; display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 99px;
      background: rgba(0, 0, 0, .45); color: #fff; font-size: 11.5px; font-weight: 700; letter-spacing: .4px; backdrop-filter: blur(6px); }
    .badge-live b { width: 8px; height: 8px; border-radius: 50%; background: #ef4444; animation: pulseRing 1.4s infinite; --c: #ef4444; }
    .tools { position: absolute; right: 12px; top: 12px; z-index: 3; display: flex; gap: 6px; }
    .tools button { width: 36px; height: 36px; border-radius: 12px; border: 0; background: rgba(0, 0, 0, .45); color: #fff; display: grid; place-items: center; cursor: pointer; backdrop-filter: blur(6px); }
    .hint { position: absolute; left: 0; right: 0; bottom: 14px; z-index: 3; text-align: center; color: #e8f1ed; font-size: 13px; font-weight: 600; text-shadow: 0 1px 4px rgba(0,0,0,.5); }
    .state { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; color: #cfe7dc; padding: 24px; z-index: 1; }
    .state h4 { color: #fff; margin: 12px 0 6px; font-size: 16px; }
    .state p { font-size: 13px; max-width: 320px; margin: 0 auto; line-height: 1.5; }
    .state .ico { width: 64px; height: 64px; border-radius: 20px; display: grid; place-items: center; margin: 0 auto; background: rgba(255,255,255,.08); color: var(--gold-400); animation: floatY 3s ease-in-out infinite; }
    .alt { display: grid; grid-template-columns: auto 1fr; gap: 10px; margin-top: 12px; }
    .alt form { display: flex; gap: 8px; }
    .alt input[type=file] { display: none; }
    .flash { position: absolute; inset: 0; z-index: 4; background: #4ade80; opacity: 0; pointer-events: none; }
    .flash.on { animation: flash .5s ease-out; }
    @keyframes flash { 0% { opacity: .55; } 100% { opacity: 0; } }
  `],
  template: `
    <div class="viewport" [class.hit]="hit()">
      <video #video playsinline muted [style.--flip]="facing() === 'user' ? -1 : 1" [hidden]="mode() !== 'camera'"></video>
      @if (mode() === 'camera') {
        <div class="badge-live"><b></b> LIVE</div>
        <div class="tools">
          @if (cameras() > 1) { <button type="button" title="Switch camera" (click)="flip()"><app-icon name="switch-camera" [size]="18" /></button> }
          <button type="button" title="Stop camera" (click)="stop()"><app-icon name="x" [size]="18" /></button>
        </div>
        <div class="frame"><i></i><i></i><i></i><i></i><span class="laser"></span></div>
        <div class="hint">{{ hit() ? 'QR code captured' : 'Hold the QR code inside the frame' }}</div>
      } @else {
        <div class="state"><div>
          <div class="ico"><app-icon [name]="mode() === 'starting' ? 'camera' : 'qr'" [size]="30" /></div>
          @switch (mode()) {
            @case ('starting') { <h4>Starting camera…</h4><p>Allow camera access when your browser asks.</p> }
            @case ('denied') { <h4>Camera unavailable</h4><p>{{ error() || 'Camera access was blocked.' }} Upload a photo of the QR code or type the reference below.</p>
              <button class="btn sm" style="margin-top:12px" type="button" (click)="start()"><app-icon name="refresh" [size]="14" /> Try camera again</button> }
            @default { <h4>Scan a QR code</h4><p>Scan the QR on a deployment letter or officer ID card.</p>
              <button class="btn primary sm" style="margin-top:12px" type="button" (click)="start()"><app-icon name="camera" [size]="14" /> Start camera</button> }
          }
        </div></div>
      }
      <div class="flash" [class.on]="hit()"></div>
    </div>
    <div class="alt">
      <label class="btn sm" title="Decode a photo of the QR code"><app-icon name="image" [size]="15" /> Upload image<input type="file" accept="image/*" (change)="fromFile($event)" /></label>
      <form (submit)="$event.preventDefault(); manual()">
        <input class="input sm" name="code" [(ngModel)]="typed" placeholder="or type reference / IPPIS no, e.g. OHCSF/RDP/2026/00012" />
        <button class="btn sm primary" type="submit" [disabled]="!typed.trim()"><app-icon name="arrow-right" [size]="15" /></button>
      </form>
    </div>
  `,
})
export class QrScannerComponent implements OnDestroy {
  readonly scanned = output<string>();
  readonly failed = output<string>();
  private video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  readonly mode = signal<Mode | 'idle'>('idle');
  readonly hit = signal(false);
  readonly error = signal('');
  readonly facing = signal<'environment' | 'user'>('environment');
  readonly cameras = signal(0);
  typed = '';
  private stream?: MediaStream;
  private raf = 0;
  private canvas = document.createElement('canvas');
  private ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;

  constructor() {
    afterNextRender(() => this.start());
  }

  async start(): Promise<void> {
    this.stop();
    this.hit.set(false);
    if (!navigator.mediaDevices?.getUserMedia) {
      this.error.set('This browser cannot open the camera (a secure https:// or localhost address is required).');
      this.mode.set('denied');
      return;
    }
    this.mode.set('starting');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: this.facing() }, width: { ideal: 1280 } }, audio: false });
      const v = this.video().nativeElement;
      v.srcObject = this.stream;
      await v.play();
      this.mode.set('camera');
      navigator.mediaDevices.enumerateDevices().then((d) => this.cameras.set(d.filter((x) => x.kind === 'videoinput').length)).catch(() => {});
      this.tick();
    } catch (e) {
      this.error.set(e instanceof DOMException && e.name === 'NotAllowedError' ? 'Camera permission was denied.' : 'No camera was found.');
      this.mode.set('denied');
    }
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    if (this.mode() === 'camera' || this.mode() === 'starting') this.mode.set('idle');
  }

  flip(): void {
    this.facing.update((f) => (f === 'user' ? 'environment' : 'user'));
    this.start();
  }

  /** Restart scanning after a result was handled. */
  reset(): void {
    this.hit.set(false);
    this.typed = '';
    if (this.stream) this.tick(); else this.start();
  }

  private tick(): void {
    const v = this.video().nativeElement;
    const loop = () => {
      if (!this.stream || this.hit()) return;
      if (v.readyState === v.HAVE_ENOUGH_DATA && v.videoWidth) {
        const scale = Math.min(1, 720 / v.videoWidth);
        this.canvas.width = Math.round(v.videoWidth * scale);
        this.canvas.height = Math.round(v.videoHeight * scale);
        this.ctx.drawImage(v, 0, 0, this.canvas.width, this.canvas.height);
        const img = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
        const code = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
        if (code?.data) return this.found(code.data);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  fromFile(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
      this.canvas.width = Math.round(img.width * scale);
      this.canvas.height = Math.round(img.height * scale);
      this.ctx.drawImage(img, 0, 0, this.canvas.width, this.canvas.height);
      const data = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);
      const code = jsQR(data.data, data.width, data.height, { inversionAttempts: 'attemptBoth' });
      URL.revokeObjectURL(img.src);
      code?.data ? this.found(code.data) : this.failed.emit('No QR code was found in that image. Try a sharper, closer photo.');
    };
    img.src = URL.createObjectURL(file);
  }

  manual(): void {
    if (this.typed.trim()) this.found(this.typed.trim());
  }

  private found(code: string): void {
    this.hit.set(true);
    navigator.vibrate?.(60);
    this.scanned.emit(code);
  }

  ngOnDestroy(): void {
    this.stop();
  }
}
