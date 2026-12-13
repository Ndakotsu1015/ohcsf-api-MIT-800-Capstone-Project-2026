import { ChangeDetectionStrategy, Component, computed, ElementRef, input, signal, viewChild } from '@angular/core';
import { date } from '../core/format';
import { Employee } from '../core/models';
import { printElement, verifyUrl } from '../core/print';
import { AvatarComponent } from './avatar.component';
import { IconComponent } from './icon.component';
import { QrCodeComponent } from './qr-code.component';

/** Officer ID card with a verification QR on the back. Click to flip; printable. */
@Component({
  selector: 'app-id-card',
  imports: [AvatarComponent, QrCodeComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; }
    .wrap { perspective: 1400px; width: 100%; max-width: 380px; margin: 0 auto; }
    .card3d { position: relative; aspect-ratio: 1.586; transform-style: preserve-3d; transition: transform .8s var(--ease); cursor: pointer; }
    .card3d.flipped { transform: rotateY(180deg); }
    .face { position: absolute; inset: 0; backface-visibility: hidden; border-radius: 18px; overflow: hidden; box-shadow: 0 22px 44px -18px rgba(0, 50, 30, .45), 0 0 0 1px rgba(0,0,0,.04); color: #0f1f19; background: #fff; }
    .back { transform: rotateY(180deg); }
    .top { height: 30%; background: linear-gradient(120deg, #00543a, #008751 60%, #00a86b); color: #fff; padding: 10px 14px; display: flex; gap: 10px; align-items: center; position: relative; overflow: hidden; }
    .top::after { content: ''; position: absolute; inset: 0; background: linear-gradient(105deg, transparent 30%, rgba(255,255,255,.22) 45%, transparent 60%); background-size: 200% 100%; animation: shimmerX 4.5s linear infinite; }
    .flag { width: 30px; height: 30px; border-radius: 9px; display: grid; grid-template-columns: repeat(3, 1fr); overflow: hidden; box-shadow: 0 0 0 2px rgba(255,255,255,.6); flex: none; }
    .flag i:nth-child(odd) { background: #008751; } .flag i:nth-child(2) { background: #fff; }
    .top b { display: block; font-size: 9.5px; letter-spacing: 1.2px; opacity: .85; }
    .top strong { display: block; font-size: 10.5px; line-height: 1.25; letter-spacing: .2px; }
    .body { display: grid; grid-template-columns: 30% 1fr; gap: 12px; padding: 12px 14px; height: 70%; }
    .photo { border-radius: 12px; overflow: hidden; background: #eefbf5; align-self: start; box-shadow: 0 0 0 3px #fff, 0 0 0 4px #d7f5e8; }
    .photo app-avatar { display: block; }
    .name { font-family: 'Fraunces', Georgia, serif; font-size: 15.5px; font-weight: 700; line-height: 1.15; color: #00281c; }
    .role { font-size: 10.5px; color: #42524b; margin: 2px 0 8px; font-weight: 600; }
    dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 2px 8px; font-size: 10px; }
    dt { color: #7a8a83; font-weight: 600; text-transform: uppercase; letter-spacing: .4px; font-size: 8.5px; align-self: center; }
    dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
    .stripe { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; background: linear-gradient(90deg, #008751 33%, #fff 33% 66%, #008751 66%); }
    .back .inner { display: grid; grid-template-columns: auto 1fr; gap: 14px; align-items: center; padding: 16px; height: 100%; }
    .back h5 { margin: 0 0 4px; font-size: 12px; color: #00543a; letter-spacing: .3px; }
    .back p { margin: 0 0 6px; font-size: 9.5px; color: #42524b; line-height: 1.45; }
    .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
    .chip2 { font-size: 9px; font-weight: 700; padding: 3px 7px; border-radius: 99px; background: #eefbf5; color: #006b48; display: inline-flex; gap: 4px; align-items: center; }
    .chip2.warn { background: #fbf1cc; color: #8a6d00; }
    .holo { position: absolute; right: 14px; bottom: 16px; width: 44px; height: 44px; border-radius: 50%; opacity: .55;
      background: conic-gradient(from 0deg, #4ade80, #60a5fa, #c084fc, #facc15, #4ade80); filter: blur(.3px); mix-blend-mode: multiply; animation: spin 9s linear infinite; }
    .actions { display: flex; justify-content: center; gap: 8px; margin-top: 14px; }
    @keyframes spin { to { transform: rotate(360deg); } }
    @media print { .card3d { transform: none !important; aspect-ratio: auto; } .face { position: relative; width: 85.6mm; height: 54mm; margin-bottom: 6mm; box-shadow: 0 0 0 .3mm #ccc; } .back { transform: none; } .wrap { max-width: none; } }
  `],
  template: `
    <div class="wrap" #area>
      <div class="card3d" [class.flipped]="flipped()" (click)="flipped.set(!flipped())" title="Click to flip">
        <div class="face front">
          <div class="top"><span class="flag"><i></i><i></i><i></i></span>
            <div><b>FEDERAL REPUBLIC OF NIGERIA</b><strong>OFFICE OF THE HEAD OF THE CIVIL SERVICE OF THE FEDERATION</strong></div></div>
          <div class="body">
            <div class="photo"><app-avatar [seed]="employee().id" [gender]="employee().gender" [photo]="employee().photo_url" [size]="200" /></div>
            <div>
              <div class="name">{{ employee().title }} {{ employee().first_name }} {{ employee().last_name }}</div>
              <div class="role">{{ employee().designation?.name }}</div>
              <dl>
                <dt>IPPIS</dt><dd>{{ employee().ippis_no }}</dd>
                <dt>File No</dt><dd>{{ employee().file_no }}</dd>
                <dt>MDA</dt><dd>{{ employee().ministry?.acronym || employee().ministry?.name }}</dd>
                <dt>Grade</dt><dd>{{ employee().grade_level?.name }}</dd>
              </dl>
            </div>
          </div>
          <span class="stripe"></span>
        </div>
        <div class="face back">
          <div class="inner">
            <app-qr [data]="qrData()" [size]="118" />
            <div>
              <h5>SCAN TO VERIFY</h5>
              <p>This card remains the property of the Federal Government of Nigeria. Scan the code to confirm the holder's identity and current posting.</p>
              <p>If found, return to the nearest Federal Secretariat or OHCSF, Abuja.</p>
              <div class="chips">
                <span class="chip2" [class.warn]="employee().enrollment_status === 'Pending'">● {{ employee().enrollment_status ?? 'Pending' }}</span>
                @if (employee().biometric) { <span class="chip2">● Biometrics on file</span> }
                <span class="chip2">Issued {{ issued() }}</span>
              </div>
            </div>
          </div>
          <span class="holo"></span>
          <span class="stripe"></span>
        </div>
      </div>
    </div>
    @if (showActions()) {
      <div class="actions no-print">
        <button class="btn sm" (click)="flipped.set(!flipped())"><app-icon name="refresh" [size]="14" /> Flip card</button>
        <button class="btn sm primary" (click)="print()"><app-icon name="printer" [size]="14" /> Print ID card</button>
      </div>
    }
  `,
})
export class IdCardComponent {
  readonly employee = input.required<Employee>();
  readonly showActions = input(true);
  readonly flipped = signal(false);
  private area = viewChild<ElementRef<HTMLElement>>('area');
  readonly qrData = computed(() => verifyUrl(this.employee().qr_token));
  readonly issued = computed(() => date(this.employee().enrolled_at ?? this.employee().created_at, { month: 'short', year: 'numeric' }));

  print(): void { printElement(this.area()?.nativeElement); }
}
