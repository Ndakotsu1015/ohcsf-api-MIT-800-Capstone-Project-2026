import { ChangeDetectionStrategy, Component, computed, ElementRef, inject, input, viewChild } from '@angular/core';
import { date } from '../core/format';
import { Deployment } from '../core/models';
import { printElement, verifyUrl } from '../core/print';
import { SettingsService } from '../core/settings.service';
import { IconComponent } from './icon.component';
import { QrCodeComponent } from './qr-code.component';

/** Official deployment / re-deployment letter with a verification QR. */
@Component({
  selector: 'app-deployment-letter',
  imports: [QrCodeComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; }
    .paper { position: relative; background: #fff; color: #1b2620; border-radius: 6px; padding: 40px 46px 34px; box-shadow: 0 30px 60px -30px rgba(0,40,28,.45), 0 0 0 1px rgba(0,0,0,.05);
      font-family: 'Fraunces', Georgia, serif; font-size: 13.5px; line-height: 1.65; overflow: hidden; animation: fadeUp .5s var(--ease) both; }
    .paper::before { content: ''; position: absolute; inset: 0; background: repeating-linear-gradient(135deg, transparent 0 22px, rgba(0,135,81,.025) 22px 23px); pointer-events: none; }
    .wm { position: absolute; left: 50%; top: 52%; transform: translate(-50%, -50%) rotate(-24deg); font: 800 82px 'Plus Jakarta Sans', sans-serif; color: rgba(0,135,81,.05); letter-spacing: 6px; white-space: nowrap; pointer-events: none; }
    header { text-align: center; border-bottom: 3px double #008751; padding-bottom: 14px; margin-bottom: 18px; position: relative; }
    .crest { width: 54px; height: 54px; border-radius: 50%; margin: 0 auto 8px; display: grid; place-items: center; background: radial-gradient(circle, #eefbf5, #d7f5e8); box-shadow: 0 0 0 3px #fff, 0 0 0 4px #c8a415; }
    .crest .flag { width: 30px; height: 20px; display: grid; grid-template-columns: repeat(3, 1fr); border-radius: 3px; overflow: hidden; box-shadow: 0 0 0 1px #cfd9d4; }
    .flag i:nth-child(odd) { background: #008751; } .flag i:nth-child(2) { background: #fff; }
    header h2 { margin: 0; font-size: 17px; letter-spacing: .6px; color: #00543a; }
    header p { margin: 2px 0 0; font: 500 11.5px 'Plus Jakarta Sans', sans-serif; color: #5b6b64; }
    .meta { display: flex; justify-content: space-between; font: 600 12px 'Plus Jakarta Sans', sans-serif; margin-bottom: 16px; }
    .to { margin-bottom: 14px; }
    h3 { text-align: center; text-decoration: underline; font-size: 14px; letter-spacing: .5px; margin: 6px 0 14px; }
    p { margin: 0 0 11px; text-align: justify; }
    table { width: 100%; border-collapse: collapse; margin: 6px 0 14px; font: 12.5px 'Plus Jakarta Sans', sans-serif; }
    td { padding: 6px 10px; border: 1px solid #e3e9e6; } td:first-child { width: 36%; background: #f6f8f7; font-weight: 700; color: #42524b; }
    .foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 22px; gap: 20px; }
    .sign .line { width: 200px; height: 34px; border-bottom: 1px solid #1b2620; position: relative; }
    .sign .line::after { content: ''; position: absolute; left: 10px; bottom: 4px; width: 150px; height: 26px;
      background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 150 26'%3E%3Cpath d='M2 20c10-14 18-16 22-6s8 8 14-4 10-10 12 2 10 6 18-6 14 4 20 6 18-10 26-8' fill='none' stroke='%23003d2b' stroke-width='1.6'/%3E%3C/svg%3E") no-repeat;
      stroke-dasharray: 300; animation: fadeUp .8s .3s var(--ease) both; }
    .sign b { display: block; margin-top: 6px; font-size: 13px; } .sign small { font: 500 11.5px 'Plus Jakarta Sans', sans-serif; color: #5b6b64; }
    .qr { text-align: center; font: 600 10px 'Plus Jakarta Sans', sans-serif; color: #42524b; }
    .qr small { display: block; margin-top: 4px; font-variant-numeric: tabular-nums; }
    .stamp { position: absolute; right: 150px; bottom: 70px; padding: 8px 14px; border: 3px solid #008751; color: #008751; border-radius: 10px; font: 800 13px 'Plus Jakarta Sans', sans-serif; letter-spacing: 2px; opacity: .75; animation: stampIn .7s .4s var(--ease) both; }
    .stamp.pending { border-color: #c8a415; color: #a88a10; }
    .actions { display: flex; justify-content: flex-end; gap: 8px; margin-bottom: 12px; }
    @media (max-width: 640px) { .paper { padding: 26px 20px; } .stamp { display: none; } }
  `],
  template: `
    <div class="actions no-print"><button class="btn sm primary" (click)="print()"><app-icon name="printer" [size]="14" /> Print / Save PDF</button></div>
    <div class="paper" #paper>
      <span class="wm">OHCSF · VERIFIED</span>
      <header>
        <div class="crest"><span class="flag"><i></i><i></i><i></i></span></div>
        <h2>{{ s.get('org_name', 'Office of the Head of the Civil Service of the Federation').toUpperCase() }}</h2>
        <p>{{ s.get('office_address') }}</p>
      </header>
      <div class="meta"><span>Ref: {{ d().ref_no }}</span><span>{{ date(d().letter_issued_at ?? d().created_at, { day: 'numeric', month: 'long', year: 'numeric' }) }}</span></div>
      <div class="to">
        <b>{{ d().employee?.title }} {{ d().employee?.full_name }}</b><br />
        {{ d().employee?.designation?.name }} ({{ d().employee?.grade_level?.name }})<br />
        IPPIS No: {{ d().employee?.ippis_no }} · File No: {{ d().employee?.file_no }}
        @if (d().from_ministry) { <br />{{ d().from_ministry?.name }} }
      </div>
      <h3>LETTER OF {{ d().type === 'Deployment' ? 'DEPLOYMENT' : 'RE-DEPLOYMENT' }}</h3>
      <p>I am directed to inform you that approval has been given for your {{ d().type === 'Deployment' ? 'deployment' : 're-deployment' }}
        @if (d().from_ministry) { from the <b>{{ d().from_ministry?.name }}</b> } to the <b>{{ d().to_ministry?.name }}</b> with effect from
        <b>{{ date(d().effective_date, { day: 'numeric', month: 'long', year: 'numeric' }) }}</b>.</p>
      <table>
        <tr><td>Receiving MDA</td><td>{{ d().to_ministry?.name }}</td></tr>
        @if (d().to_department) { <tr><td>Department</td><td>{{ d().to_department?.name }}</td></tr> }
        <tr><td>Duty station</td><td>{{ d().duty_station }}{{ d().to_state ? ', ' + d().to_state?.name + ' State' : '' }}</td></tr>
        <tr><td>Category</td><td>{{ d().category }}</td></tr>
        <tr><td>Report on or before</td><td><b>{{ date(d().reporting_deadline, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}</b></td></tr>
      </table>
      <p>You are to report to the Director, Human Resource Management of the receiving MDA with this letter. Your arrival will be confirmed by scanning the QR code on this letter, after which your records on the Integrated Personnel and Payroll Information System (IPPIS) will be updated accordingly.</p>
      <p>Please accept the congratulations of the Head of the Civil Service of the Federation.</p>
      <div class="foot">
        <div class="sign"><div class="line"></div><b>{{ s.get('signatory_name') }}</b><small>For: {{ s.get('signatory_title') }}</small></div>
        <div class="qr"><app-qr [data]="qr()" [size]="104" />Scan to verify<small>{{ d().ref_no }}</small></div>
      </div>
      <span class="stamp" [class.pending]="d().status === 'Pending'">{{ d().status === 'Reported' ? 'REPORTED' : d().status === 'Pending' ? 'DRAFT' : 'APPROVED' }}</span>
    </div>
  `,
})
export class DeploymentLetterComponent {
  readonly s = inject(SettingsService);
  readonly d = input.required<Deployment>();
  readonly date = date;
  readonly qr = computed(() => verifyUrl(this.d().qr_token));
  private paper = viewChild<ElementRef<HTMLElement>>('paper');

  constructor() { this.s.load(); }

  print(): void { printElement(this.paper()?.nativeElement); }
}
