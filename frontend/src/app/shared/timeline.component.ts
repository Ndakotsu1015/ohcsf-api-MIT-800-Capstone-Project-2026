import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { date, timeAgo } from '../core/format';
import { WorkflowEvent } from '../core/models';
import { IconComponent } from './icon.component';

const STAGES: Record<string, { icon: string; color: string; label: string }> = {
  submitted: { icon: 'send', color: 'var(--blue)', label: 'Submitted' },
  reviewed: { icon: 'eye', color: 'var(--purple)', label: 'Reviewed' },
  approved: { icon: 'check-circle', color: 'var(--green-600)', label: 'Approved' },
  rejected: { icon: 'x-circle', color: 'var(--red)', label: 'Rejected' },
  letter_issued: { icon: 'file-text', color: 'var(--gold-500)', label: 'Letter issued' },
  reported: { icon: 'map-pin', color: 'var(--teal)', label: 'Reported for duty' },
};

/**
 * Tracking timeline. Completed events animate in; stages still to come
 * (based on the workflow) are shown as ghosts so the officer sees what is next.
 */
@Component({
  selector: 'app-timeline',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [`
    :host { display: block; }
    ol { list-style: none; margin: 0; padding: 0; position: relative; }
    li { position: relative; display: grid; grid-template-columns: 38px 1fr; gap: 12px; padding-bottom: 18px; animation: rowIn .45s var(--ease) both; animation-delay: calc(var(--i) * 90ms); }
    li:last-child { padding-bottom: 0; }
    li::before { content: ''; position: absolute; left: 18px; top: 38px; bottom: 0; width: 2px; background: var(--border); }
    li.done::before { background: linear-gradient(var(--c), color-mix(in srgb, var(--c) 25%, var(--border))); transform-origin: top; animation: grow .6s var(--ease) both; animation-delay: calc(var(--i) * 90ms + 200ms); }
    li:last-child::before { display: none; }
    .dot { width: 38px; height: 38px; border-radius: 13px; display: grid; place-items: center; background: color-mix(in srgb, var(--c) 13%, var(--surface)); color: var(--c); position: relative; z-index: 1; }
    li.current .dot { animation: pulseRing 1.8s ease-out infinite; }
    li.ghost .dot { background: var(--surface-2); color: var(--muted); border: 1.5px dashed var(--border-strong); }
    li.ghost { opacity: .7; }
    .t { font-weight: 700; font-size: 13.5px; display: flex; gap: 8px; align-items: baseline; flex-wrap: wrap; }
    .t small { font-weight: 500; color: var(--muted); font-size: 11.5px; }
    .n { font-size: 12.5px; color: var(--text-2); margin-top: 3px; line-height: 1.45; }
    .by { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
    @keyframes grow { from { transform: scaleY(0); } }
  `],
  template: `
    <ol>
      @for (e of events(); track e.id; let i = $index; let last = $last) {
        <li class="done" [class.current]="last && !upcoming().length" [style.--i]="i" [style.--c]="meta(e.stage).color">
          <span class="dot"><app-icon [name]="meta(e.stage).icon" [size]="18" /></span>
          <div>
            <div class="t">{{ e.title }} <small [title]="date(e.created_at, { dateStyle: 'full' })">{{ date(e.created_at, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }} · {{ timeAgo(e.created_at) }}</small></div>
            @if (e.note) { <div class="n">{{ e.note }}</div> }
            @if (e.user) { <div class="by">by {{ e.user.name }}</div> }
          </div>
        </li>
      }
      @for (s of upcoming(); track s; let i = $index) {
        <li class="ghost" [style.--i]="events().length + i" [style.--c]="'var(--muted)'">
          <span class="dot"><app-icon [name]="meta(s).icon" [size]="17" /></span>
          <div><div class="t">{{ meta(s).label }} <small>awaiting</small></div></div>
        </li>
      }
    </ol>
  `,
})
export class TimelineComponent {
  readonly events = input<WorkflowEvent[]>([]);
  /** Workflow stages in order; those not yet reached are shown as upcoming. */
  readonly flow = input<string[]>(['submitted', 'approved', 'letter_issued', 'reported']);
  readonly date = date;
  readonly timeAgo = timeAgo;

  readonly upcoming = computed(() => {
    const seen = new Set<string>(this.events().map((e) => e.stage));
    if (seen.has('rejected')) return [];
    return this.flow().filter((s) => !seen.has(s));
  });

  meta(stage: string) {
    return STAGES[stage] ?? { icon: 'info', color: 'var(--muted)', label: stage };
  }
}
