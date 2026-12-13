import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Api, errorMessage } from '../../core/api.service';
import { Auth } from '../../core/auth.service';
import { date, naira } from '../../core/format';
import { Training } from '../../core/models';
import { ToastService } from '../../core/toast.service';
import { AvatarComponent, EmployeePickerComponent, EmptyComponent, IconComponent, ModalComponent, PickedEmployee, StatCardComponent, StatusBadgeComponent } from '../../shared';

@Component({
  selector: 'app-training-detail',
  imports: [FormsModule, RouterLink, IconComponent, AvatarComponent, StatusBadgeComponent, EmptyComponent, ModalComponent, EmployeePickerComponent, StatCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './training-detail.component.html',
  styles: [`
    .back { display: inline-flex; align-items: center; gap: 6px; color: var(--muted); text-decoration: none; font-size: 13px; font-weight: 600; margin-bottom: 14px; }
    .hero { padding: 26px; border-radius: var(--radius-lg); color: #fff; background: linear-gradient(120deg, #006b48, #003d2b); position: relative; overflow: hidden; animation: fadeUp .5s var(--ease) both; }
    .hero::after { content: ''; position: absolute; right: -60px; top: -60px; width: 260px; height: 260px; border-radius: 50%; background: radial-gradient(circle, rgba(200,164,21,.4), transparent 70%); }
    .hero h1 { font-family: 'Fraunces', serif; font-weight: 600; font-size: 28px; margin: 8px 0 6px; }
    .hero .meta { display: flex; gap: 18px; flex-wrap: wrap; color: #b9e4d1; font-size: 13px; }
    .hero .meta span { display: inline-flex; gap: 6px; align-items: center; }
    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin: 20px 0; }
    .score { width: 72px; height: 34px; }
    .queue { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    .queue span { display: inline-flex; align-items: center; gap: 6px; padding: 4px 6px 4px 4px; border-radius: 99px; background: var(--green-50); font-size: 12.5px; font-weight: 600; }
    .queue button { border: 0; background: none; cursor: pointer; color: var(--muted); display: grid; }
    @media (max-width: 900px) { .stats { grid-template-columns: 1fr 1fr; } }
  `],
})
export class TrainingDetailComponent implements OnInit {
  readonly id = input.required<string>();
  private api = inject(Api);
  private toast = inject(ToastService);
  readonly auth = inject(Auth);
  readonly t = signal<Training | null>(null);
  readonly enrolling = signal(false);
  readonly queue = signal<PickedEmployee[]>([]);
  readonly date = date;
  readonly naira = naira;
  picked: PickedEmployee | null = null;

  readonly counts = computed(() => {
    const p = this.t()?.participants ?? [];
    const scored = p.filter((x) => x.score != null);
    return {
      total: p.length,
      completed: p.filter((x) => x.status === 'Completed').length,
      avg: scored.length ? Math.round(scored.reduce((s, x) => s + (x.score ?? 0), 0) / scored.length) : 0,
      cost: p.length * (this.t()?.cost_per_head ?? 0),
    };
  });

  ngOnInit(): void { this.load(); }
  async load(): Promise<void> { this.t.set((await this.api.get<{ data: Training }>(`trainings/${this.id()}`)).data); }

  addToQueue(p: PickedEmployee | null): void {
    if (p && !this.queue().some((q) => q.id === p.id)) this.queue.update((q) => [...q, p]);
    setTimeout(() => (this.picked = null));
  }

  async enroll(): Promise<void> {
    try {
      const res = await this.api.post<{ message: string }>(`trainings/${this.id()}/participants`, { employee_ids: this.queue().map((q) => q.id) });
      this.toast.success(res.message ?? 'Participants nominated');
      this.enrolling.set(false); this.queue.set([]);
      this.load();
    } catch (e) { this.toast.error('Could not enrol', errorMessage(e)); }
  }

  async update(p: { id: number; status: string; score: number | null }): Promise<void> {
    try {
      await this.api.patch(`training-participants/${p.id}`, { status: p.status, score: p.score || null });
      this.toast.success('Participant updated');
      this.load();
    } catch (e) { this.toast.error('Update failed', errorMessage(e)); }
  }

  async remove(id: number): Promise<void> {
    try { await this.api.delete(`training-participants/${id}`); this.toast.info('Participant removed'); this.load(); }
    catch (e) { this.toast.error('Could not remove', errorMessage(e)); }
  }
}
