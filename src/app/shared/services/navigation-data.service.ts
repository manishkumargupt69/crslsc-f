import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class NavigationDataService {
    data: any = null;

    setData(data: any) {
        this.data = data;
    }

    getData() {
        const temp = this.data;
        this.data = null; // Clear after reading to avoid stale data
        return temp;
    }
}
