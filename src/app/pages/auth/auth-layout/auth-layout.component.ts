import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './auth-layout.component.html',
  styleUrls: ['./auth-layout.component.scss']
})
export class AuthLayoutComponent implements OnInit, OnDestroy {
  images = [
    { src: '/images/csrlsc-image/login-page1.jpg', title: 'Logistics & Supply Chain', desc: 'Smart, reliable, and efficient logistics solutions.' },
    { src: '/images/csrlsc-image/login-page2.png', title: 'Smart Supply Chain Management', desc: 'Optimizing every step from pickup to final delivery.' },
    // { src: 'layout/images/slider/3.png', title: 'Premium Air Cargo', desc: 'When speed and priority matter most.' }
  ];
  activeIndex = 0;
  private intervalId: any;

  ngOnInit() {
    this.startSlider();
  }

  ngOnDestroy() {
    this.stopSlider();
  }

  startSlider() {
    this.intervalId = setInterval(() => {
      this.activeIndex = (this.activeIndex + 1) % this.images.length;
    }, 5000); // 5 seconds per slide
  }

  stopSlider() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
  }

  setSlide(index: number) {
    this.activeIndex = index;
    this.stopSlider();
    this.startSlider(); // reset timer
  }
}
