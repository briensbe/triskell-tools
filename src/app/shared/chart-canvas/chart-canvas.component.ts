import {
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  ChartConfiguration,
  DoughnutController,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(
  BarController,
  DoughnutController,
  LineController,
  BarElement,
  ArcElement,
  LineElement,
  PointElement,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend
);

@Component({
  selector: 'app-chart-canvas',
  standalone: true,
  templateUrl: './chart-canvas.component.html',
  styleUrl: './chart-canvas.component.css',
})
export class ChartCanvasComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasEl =
    viewChild<ElementRef<HTMLCanvasElement>>('canvasEl');

  readonly config = input.required<ChartConfiguration>();
  readonly height = input<number>(280);
  readonly ariaLabel = input<string>('Graphique analytique');
  readonly ariaDetailsId = input<string | null>(null);

  private chartInstance: Chart | null = null;

  constructor() {
    effect(() => {
      const ref = this.canvasEl();
      const cfg = this.config();
      if (!ref) return;

      this.destroyChart();

      const canvas = ref.nativeElement;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      this.chartInstance = new Chart(ctx, cfg);
    });

    this.destroyRef.onDestroy(() => {
      this.destroyChart();
    });
  }

  private destroyChart(): void {
    if (this.chartInstance) {
      this.chartInstance.destroy();
      this.chartInstance = null;
    }
  }
}
