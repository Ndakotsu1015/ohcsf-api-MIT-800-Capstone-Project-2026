import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, output, signal, viewChild } from '@angular/core';
import { IconComponent } from '../../shared/icon.component';

/** Webcam face capture with an oval guide and a 3-2-1 countdown. Upload fallback. */
@Component({
  selector: 'app-face-capture',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    .cam { position: relative; aspect-ratio: 4 / 5; max-width: 340px; margin: 0 auto; border-radius: 24px; overflow: hidden; background: radial-gradient(circle at 50% 35%, #12382a, #00140d); }
    video { width: 100%; height: 100%; object-fit: cover; transform: scaleX(-1); display: block; }
    .oval { position: absolute; left: 50%; top: 46%; width: 62%; height: 66%; transform: translate(-50%, -50%); border-radius: 50%;
      box-shadow: 0 0 0 100vmax rgba(0, 20, 13, .55); border: 3px dashed rgba(255,255,255,.75); transition: border-color .3s; }
    .oval.ready { border-style: solid; border-color: #4ade80; animation: pulseRing 1.6s infinite; --c: #4ade80; }
    .count { position: absolute; inset: 0; display: grid; place-items: center; font: 800 96px 'Plus Jakarta Sans', sans-serif; color: #fff; text-shadow: 0 6px 30px rgba(0,0,0,.5); animation: pop .9s var(--ease-spring) both; }
    .flash { position: absolute; inset: 0; background: #fff; animation: fl .5s ease-out both; }
    @keyframes fl { from { opacity: .9; } to { opacity: 0; } }
    .msg { position: absolute; inset: 0; display: grid; place-items: center; text-align: center; padding: 24px; color: #cfe7dc; font-size: 13px; }
    .msg app-icon { color: var(--gold-400); }
    .tip { position: absolute; left: 0; right: 0; bottom: 12px; text-align: center; color: #fff; font-size: 12.5px; font-weight: 600; text-shadow: 0 1px 4px rgba(0,0,0,.6); }
    .row2 { display: flex; justify-content: center; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
    input[type=file] { display: none; }
  `],
  template: `
    <div class="cam">
      <video #video playsinline muted [hidden]="!live()"></video>
      @if (live()) {
        <div class="oval" [class.ready]="!counting()"></div>
        <div class="tip">Centre the face in the oval · good lighting · no cap or glasses</div>
      } @else {
        <div class="msg"><div><app-icon name="scan-face" [size]="42" /><p>{{ error() || 'Start the camera to take a live photo, or upload a passport photograph.' }}</p></div></div>
      }
      @if (counting()) { <div class="count">{{ counting() }}</div> }
      @if (flash()) { <div class="flash"></div> }
    </div>
    <div class="row2">
      @if (live()) {
        <button class="btn primary" type="button" [disabled]="!!counting()" (click)="snap()"><app-icon name="camera" [size]="16" /> Capture photo</button>
        <button class="btn" type="button" (click)="stop()">Stop camera</button>
      } @else {
        <button class="btn primary" type="button" (click)="start()"><app-icon name="camera" [size]="16" /> Start camera</button>
      }
      <label class="btn"><app-icon name="upload" [size]="16" /> Upload photo<input type="file" accept="image/*" (change)="upload($event)" /></label>
    </div>
  `,
})
export class FaceCaptureComponent implements OnDestroy {
  readonly captured = output<string>();
  private video = viewChild.required<ElementRef<HTMLVideoElement>>('video');
  readonly live = signal(false);
  readonly counting = signal(0);
  readonly flash = signal(false);
  readonly error = signal('');
  private stream?: MediaStream;

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) { this.error.set('Camera not available in this browser. Upload a photo instead.'); return; }
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 } }, audio: false });
      const v = this.video().nativeElement;
      v.srcObject = this.stream;
      await v.play();
      this.live.set(true);
      this.error.set('');
    } catch {
      this.error.set('Camera access was blocked or no camera was found. Upload a passport photograph instead.');
    }
  }

  stop(): void {
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
    this.live.set(false);
  }

  async snap(): Promise<void> {
    for (const n of [3, 2, 1]) { this.counting.set(n); await new Promise((r) => setTimeout(r, 750)); }
    this.counting.set(0);
    const v = this.video().nativeElement;
    // Centre-crop to a 4:5 passport frame, mirrored like the preview.
    const h = v.videoHeight, w = Math.min(v.videoWidth, Math.round(h * 0.8));
    const c = document.createElement('canvas');
    c.width = 480; c.height = 600;
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width, 0); ctx.scale(-1, 1);
    ctx.drawImage(v, (v.videoWidth - w) / 2, 0, w, h, 0, 0, c.width, c.height);
    this.flash.set(true);
    setTimeout(() => this.flash.set(false), 500);
    this.captured.emit(c.toDataURL('image/jpeg', 0.86));
    this.stop();
  }

  upload(ev: Event): void {
    const file = (ev.target as HTMLInputElement).files?.[0];
    (ev.target as HTMLInputElement).value = '';
    if (!file) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 600 / img.height, 480 / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      this.captured.emit(c.toDataURL('image/jpeg', 0.88));
    };
    img.src = URL.createObjectURL(file);
  }

  ngOnDestroy(): void { this.stop(); }
}
