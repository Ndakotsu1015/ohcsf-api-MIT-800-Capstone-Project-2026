import { afterNextRender, ChangeDetectionStrategy, Component, effect, ElementRef, inject, input, OnDestroy, viewChild } from '@angular/core';
import { Chart, ChartConfiguration, registerables } from 'chart.js';

Chart.register(...registerables);
Chart.defaults.font.family = "'Plus Jakarta Sans', system-ui, sans-serif";
Chart.defaults.font.size = 12;
Chart.defaults.plugins.legend.labels.usePointStyle = true;
Chart.defaults.plugins.legend.labels.boxWidth = 8;
Chart.defaults.plugins.tooltip.padding = 10;
Chart.defaults.plugins.tooltip.cornerRadius = 10;
Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(0, 40, 28, .92)';
Chart.defaults.animation = { duration: 1100, easing: 'easeOutQuart' };

export const PALETTE = ['#008751', '#c8a415', '#2f80ed', '#8b5cf6', '#f2994a', '#12a4a0', '#e5484d', '#00543a', '#56ccf2', '#bb6bd9'];

@Component({
  selector: 'app-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.height.px]': 'height()', style: 'display:block;position:relative' },
  template: `<canvas #canvas></canvas>`,
})
export class ChartComponent implements OnDestroy {
  readonly config = input.required<ChartConfiguration>();
  readonly height = input(280);
  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private chart?: Chart;
  private ready = false;
  private observer?: ResizeObserver;
  private onVisible = () => { if (document.visibilityState === 'visible') this.redraw(); };

  constructor() {
    afterNextRender(() => {
      this.ready = true;
      // Create the chart only once the card has a real size; a chart built in a
      // 0px-wide container (mid page-transition, hidden tab) can stay blank.
      this.observer = new ResizeObserver(() => {
        if (this.host.nativeElement.clientWidth > 0) this.chart ? this.chart.resize() : this.render();
      });
      this.observer.observe(this.host.nativeElement);
      document.addEventListener('visibilitychange', this.onVisible);
      this.render();
    });
    effect(() => { this.config(); if (this.ready) this.render(); });
  }

  private render(): void {
    if (this.host.nativeElement.clientWidth === 0) return; // ResizeObserver retries
    const cfg = this.config();
    const dark = document.documentElement.dataset['theme'] === 'dark';
    Chart.defaults.color = dark ? '#9fb3aa' : '#6b7c75';
    Chart.defaults.borderColor = dark ? 'rgba(255,255,255,.06)' : 'rgba(15,31,25,.06)';
    cfg.options = { responsive: true, maintainAspectRatio: false, ...cfg.options };
    if (this.chart) {
      this.chart.data = cfg.data;
      this.chart.update();
      return;
    }
    this.chart = new Chart(this.canvas().nativeElement, cfg);
    // Safety net: if the canvas came out at the wrong size, redraw it.
    requestAnimationFrame(() => { if (this.chart && this.chart.width !== this.host.nativeElement.clientWidth) this.redraw(); });
  }

  private redraw(): void {
    if (!this.chart) return;
    this.chart.resize();
    this.chart.update('none');
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisible);
    this.chart?.destroy();
  }
}
