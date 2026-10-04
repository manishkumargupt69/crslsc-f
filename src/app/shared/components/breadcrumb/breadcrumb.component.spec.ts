import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { BreadcrumbComponent } from './breadcrumb.component';

describe('BreadcrumbComponent', () => {
  let fixture: ComponentFixture<BreadcrumbComponent>;
  let component: BreadcrumbComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BreadcrumbComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            root: {
              children: [
                {
                  snapshot: {
                    url: [{ path: 'masters' }],
                    data: { breadcrumb: 'navbar.masters' },
                  },
                  children: [
                    {
                      snapshot: {
                        url: [{ path: 'clients' }],
                        data: { breadcrumb: 'navbar.clients' },
                      },
                      children: [],
                    },
                  ],
                },
              ],
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BreadcrumbComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should initialize and build breadcrumb trail from activated route hierarchy', () => {
    expect(component).toBeTruthy();
    const items = component.breadcrumbs();
    expect(items.length).toBe(2);
    expect(items[0]?.labelKey).toBe('navbar.masters');
    expect(items[0]?.routerLink).toBe('/masters');
    expect(items[1]?.labelKey).toBe('navbar.clients');
    expect(items[1]?.routerLink).toBe('/masters/clients');
  });
});
