import { Component } from '@angular/core';
import { CnTrackingUiComponent } from '../cn-tracking-ui/cn-tracking-ui.component';

@Component({
    selector: 'app-cn-tracking',
    standalone: true,
    imports: [CnTrackingUiComponent],
    templateUrl: './cn-tracking.component.html',
    styleUrls: ['./cn-tracking.component.scss']
})
export class CnTrackingComponent {}
