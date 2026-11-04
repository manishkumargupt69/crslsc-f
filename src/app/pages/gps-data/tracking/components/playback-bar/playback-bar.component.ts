import {
  Component, Input, Output, EventEmitter,
  ChangeDetectionStrategy, OnChanges
} from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { SliderModule } from 'primeng/slider';
import { CalendarModule } from 'primeng/calendar';
import { TooltipModule } from 'primeng/tooltip';
import { TagModule } from 'primeng/tag';

import { PlaybackSession, PlaybackProgress, PlaybackSpeed } from '@/pages/gps-data/tracking/tracking.model';

@Component({
  selector: 'app-playback-bar',
  standalone: true,
  imports: [
    CommonModule, FormsModule,
    ButtonModule, SliderModule, CalendarModule,
    TooltipModule, TagModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './playback-bar.component.html',
  styleUrls: ['./playback-bar.component.scss']
})
export class PlaybackBarComponent implements OnChanges {
  @Input() session: PlaybackSession | null = null;
  @Input() vehicleNo?: string;
  @Input() isPlaying = false;
  @Input() progressData: PlaybackProgress | null = null;
  @Input() speed: PlaybackSpeed = 1;
  @Input() dateRange: Date[] = [];

  @Output() playClicked = new EventEmitter<void>();
  @Output() pauseClicked = new EventEmitter<void>();
  @Output() resumeClicked = new EventEmitter<void>();
  @Output() stopClicked = new EventEmitter<void>();
  @Output() seeked = new EventEmitter<number>();
  @Output() speedChanged = new EventEmitter<PlaybackSpeed>();
  @Output() dateRangeChanged = new EventEmitter<Date[]>();
  @Output() loadClicked = new EventEmitter<void>();
  @Output() closed = new EventEmitter<void>();

  localStartDate: Date | null = null;
  localEndDate: Date | null = null;
  sliderValue = 0;
  today = new Date();

  readonly speedOptions: { label: string; value: PlaybackSpeed }[] = [
    { label: '1x', value: 1 },
    { label: '2x', value: 2 },
    { label: '5x', value: 5 },
    { label: '10x', value: 10 }
  ];

  ngOnChanges(): void {
    if (this.dateRange?.length) {
      this.localStartDate = this.dateRange[0] ? new Date(this.dateRange[0]) : null;
      this.localEndDate = this.dateRange[1] ? new Date(this.dateRange[1]) : this.localStartDate ? new Date(this.localStartDate) : null;
    }
    this.sliderValue = this.progressData?.progress ?? 0;
  }

  onPlayPause(): void {
    if (!this.session || this.session.points.length === 0) {
      return;
    }

    if (this.isPlaying) {
      this.pauseClicked.emit();
      return;
    }

    const currentProgress = this.progressData?.progress ?? 0;
    if (currentProgress >= 100) {
      this.playClicked.emit();
    } else if (currentProgress > 0) {
      this.resumeClicked.emit();
    } else {
      this.playClicked.emit();
    }
  }

  onStop(): void {
    this.stopClicked.emit();
  }

  onSliderChange(value: number): void {
    this.seeked.emit(value);
  }

  onSpeedChange(speed: PlaybackSpeed): void {
    this.speedChanged.emit(speed);
  }

  onLoad(): void {
    if (!this.localStartDate) return;

    const startDate = new Date(this.localStartDate);
    const endDate = this.localEndDate ? new Date(this.localEndDate) : new Date(this.localStartDate);

    this.dateRangeChanged.emit([startDate, endDate]);
    this.loadClicked.emit();
  }

  onClose(): void {
    this.closed.emit();
  }

  get progress(): number {
    return this.progressData?.progress ?? 0;
  }

  get coveredKm(): number {
    return this.progressData?.coveredKm ?? 0;
  }

  get remainingKm(): number {
    return this.progressData?.remainingKm ?? 0;
  }

  get totalKm(): number {
    return this.progressData?.totalKm ?? this.session?.totalDistance ?? 0;
  }

  getCurrentTimestamp(): string {
    if (!this.progressData?.point) return '--:--';
    return formatDate(new Date(this.progressData.point.timestamp), 'dd-MMM-yyyy hh:mm:ss a', 'en-US');
  }

  getCurrentSpeed(): string {
    if (!this.progressData?.point) return '-- km/h';
    const rounded = Math.round(Number(this.progressData.point.speed) || 0);
    return `${rounded} km/h`;
  }

  getEventSeverity(): 'success' | 'warn' | 'danger' | 'secondary' {
    switch (this.progressData?.point?.eventType) {
      case 'running':
        return 'success';
      case 'idle':
        return 'warn';
      case 'stopped':
        return 'danger';
      default:
        return 'secondary';
    }
  }

  formatDateRange(): string {
    if (!this.localStartDate) return '';

    const format = (value: Date) => value.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    return this.localEndDate
      ? `${format(this.localStartDate)} - ${format(this.localEndDate)}`
      : format(this.localStartDate);
  }

  getStartLabel(): string {
    return this.localStartDate
      ? formatDate(this.localStartDate, 'dd-MMM-yyyy hh:mm a', 'en-US')
      : 'From';
  }

  getEndLabel(): string {
    return this.localEndDate
      ? formatDate(this.localEndDate, 'dd-MMM-yyyy hh:mm a', 'en-US')
      : 'To';
  }
}
