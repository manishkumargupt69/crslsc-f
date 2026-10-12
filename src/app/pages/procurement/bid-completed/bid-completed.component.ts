import { Component } from '@angular/core';
import { VendorPortalComponent } from '../vendor-portal/vendor-portal.component';

@Component({
  selector: 'app-bid-completed',
  standalone: true,
  imports: [VendorPortalComponent],
  templateUrl: './bid-completed.component.html',
  styleUrl: './bid-completed.component.scss'
})
export class BidCompletedComponent {}