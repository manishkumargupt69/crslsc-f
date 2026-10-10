import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SuccessCardComponent } from '../components/success-card.component';

@Component({
  selector: 'app-success-preview',
  standalone: true,
  imports: [CommonModule, SuccessCardComponent],
  template: `
    <div class="min-h-screen bg-slate-50 flex flex-col justify-between font-sans">
      <main class="flex-grow w-full md:w-[50%] mx-auto px-4 pt-2 pb-20 flex flex-col justify-center">
        <!-- Render the Success Card with Flower Shower -->
        <app-success-card></app-success-card>
      </main>

      <footer class="fixed bottom-0 left-0 right-0 bg-white py-3 px-4 text-center border-t border-slate-200 text-[11px] text-slate-400 z-30 w-full">
        <div class="max-w-4xl mx-auto">
          <p>&copy; {{ today | date: 'yyyy' }} All rights reserved.</p>
        </div>
      </footer>
    </div>
  `
})
export class SuccessPreviewComponent {
  readonly today = new Date();
}
