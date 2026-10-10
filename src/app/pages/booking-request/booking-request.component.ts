import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-booking-request',
  templateUrl: './booking-request.component.html',
  styleUrls: ['./booking-request.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterModule
  ]
})
export class BookingRequestComponent {
  
  constructor(private router: Router) {}

  navigateToCreate(): void {
    this.router.navigate(['create']);
  }

  navigateToStatus(): void {
    this.router.navigate(['status']);
  }
}
