import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { StationaryComponent } from './stationary.component';
import { ConfigService } from '../config.service';

describe('StationaryComponent', () => {
  let component: StationaryComponent;
  let fixture: ComponentFixture<StationaryComponent>;
  let configService: jasmine.SpyObj<ConfigService>;

  beforeEach(async () => {
    const configSpy = jasmine.createSpyObj('ConfigService', [
      'getStationaries',
      'getUnusedStationaries',
      'deleteStationaries',
      'extendStationaryValidity'
    ]);
    configSpy.getStationaries.and.returnValue(of({ data: { data: [], totalRecords: 0 } }));
    configSpy.getUnusedStationaries.and.returnValue(of({ status: 'success', data: { data: [] } }));

    await TestBed.configureTestingModule({
      imports: [StationaryComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ConfigService, useValue: configSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({})
          }
        }
      ]
    }).compileComponents();

    configService = TestBed.inject(ConfigService) as jasmine.SpyObj<ConfigService>;
    fixture = TestBed.createComponent(StationaryComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should toggle isOneStationarySelected based on selection', () => {
    expect(component.isOneStationarySelected).toBeFalse();

    component.onSelectionChange([{ id: 'book-1' }]);
    expect(component.isOneStationarySelected).toBeTrue();

    component.onSelectionChange([{ id: 'book-1' }, { id: 'book-2' }]);
    expect(component.isOneStationarySelected).toBeFalse();

    component.onSelectionChange(null);
    expect(component.isOneStationarySelected).toBeFalse();
  });

  it('should open stationary leaf dialog and fetch leaves on onStationaryLeafClicked', () => {
    const mockLeafData = [
      {
        id: 'leaf-1',
        leafNumber: 'GHU62LABEL',
        stationaryBookId: 'book-1',
        status: { codeValue: 'Unused' },
        stationaryBook: { bookName: 'Ghu Label' }
      }
    ];
    configService.getUnusedStationaries.and.returnValue(of({ status: 'success', data: { data: mockLeafData } }));

    component.onSelectionChange([{ id: 'book-1', bookType: { codeValue: 'GHU' } }]);
    component.onStationaryLeafClicked();

    expect(component.showStationaryLeafDialog).toBeTrue();
    expect(configService.getUnusedStationaries).toHaveBeenCalledWith({
      page: 1,
      limit: 10,
      filters: {
        stationaryBookId: {
          equals: 'book-1'
        }
      },
      include: {
        status: {
          select: {
            codeValue: true
          }
        },
        stationaryBook: {
          select: {
            bookName: true
          }
        }
      }
    });
    expect(component.stationaryLeafData).toEqual(mockLeafData);
  });

  it('should handle leaf pagination change', () => {
    component.selectedStationaryForLeaf = { id: 'book-1' };
    component.onLeafPageChange({ page: 2, rows: 10 });

    expect(component.leafPage).toBe(3);
    expect(component.leafLimit).toBe(10);
    expect(configService.getUnusedStationaries).toHaveBeenCalledWith({
      page: 3,
      limit: 10,
      filters: {
        stationaryBookId: {
          equals: 'book-1'
        }
      },
      include: {
        status: {
          select: {
            codeValue: true
          }
        },
        stationaryBook: {
          select: {
            bookName: true
          }
        }
      }
    });
  });

  it('should close stationary leaf dialog and reset state on closeStationaryLeafDialog', () => {
    component.showStationaryLeafDialog = true;
    component.stationaryLeafData = [{ id: '1' }];
    component.selectedStationaryForLeaf = { id: 'book-1' };

    component.closeStationaryLeafDialog();

    expect(component.showStationaryLeafDialog).toBeFalse();
    expect(component.stationaryLeafData.length).toBe(0);
    expect(component.selectedStationaryForLeaf).toBeNull();
  });
});

