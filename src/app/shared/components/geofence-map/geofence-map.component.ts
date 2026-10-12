import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { OlaMapsService } from '@/core/ola-maps/ola-maps.service';
import * as L from 'leaflet';
import '@/shared/leaflet-global';
import 'leaflet-draw';
import 'leaflet.path.drag';
import 'leaflet-draw-drag';

@Component({
  selector: 'app-geofence-map',
  standalone: true,
  imports: [CommonModule, ButtonModule, AutoCompleteModule, FormsModule],
  templateUrl: './geofence-map.component.html',
  styleUrl: './geofence-map.component.scss',
  encapsulation: ViewEncapsulation.None
})
export class GeofenceMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('mapContainer') mapContainer!: ElementRef<HTMLDivElement>;

  @Input() initialPolygon: any = null;
  @Input() viewOnly: boolean = false;
  @Input() centerLat: number | string | null = null;
  @Input() centerLng: number | string | null = null;
  @Input() allowedShapes: string[] = ['polygon', 'rectangle', 'circle', 'triangle'];
  @Input() enableSearch: boolean = false;
  @Input() searchText: string = '';
  @Input() searchContext: string = '';

  @Output() polygonChange = new EventEmitter<any>();
  @Output() clear = new EventEmitter<void>();
  @Output() locationSelected = new EventEmitter<{name: string, lat: number, lng: number, formattedAddress: string}>();

  private map?: L.Map;
  private drawControl?: L.Control.Draw;
  private drawnItems: L.FeatureGroup = new L.FeatureGroup();
  private centerMarkers: L.FeatureGroup = new L.FeatureGroup();
  private searchMarker?: L.Marker;
  private isInitialized = false;
  private resizeObserver?: ResizeObserver;
  private olaMapsService = inject(OlaMapsService);

  locationSuggestions: any[] = [];
  private locationMap = new Map<string, string>();

  searchLocation(event: any) {
    const query = event.query;
    if (!query || query.trim() === '') {
      this.locationSuggestions = [];
      return;
    }
    
    let searchQuery = query;
    if (this.searchContext) {
        searchQuery += ` ${this.searchContext.trim()}`;
    }
    
    this.olaMapsService.autocomplete({ input: searchQuery }).subscribe({
      next: (res: any) => {
        let predictions = res?.predictions || res?.data?.predictions || (Array.isArray(res) ? res : []);
        
        this.locationMap.clear();
        this.locationSuggestions = predictions.map((p: any) => {
           const desc = typeof p === 'string' ? p : (p.description || p.name || p.formattedAddress || 'Unknown Location');
           const placeId = p.place_id || p.id;
           if (placeId) {
             this.locationMap.set(desc, placeId);
           }
           return desc;
        });
      },
      error: () => {
        this.locationSuggestions = [];
      }
    });
  }

  onLocationSelect(event: any) {
    const selectedVal = (event && event.value !== undefined) ? event.value : event;
    const locationNameStr = typeof selectedVal === 'string' ? selectedVal : (selectedVal?.description || selectedVal?.name || selectedVal || '');
    this.searchText = locationNameStr;
    
    const placeId = this.locationMap.get(locationNameStr);
    if (placeId) {
       this.olaMapsService.getPlaceDetails(placeId).subscribe({
         next: (res: any) => this.handleLocationResult(res, locationNameStr),
         error: (err: any) => console.error('Place details error', err)
       });
    } else {
       this.olaMapsService.geocode({ address: locationNameStr }).subscribe({
         next: (res: any) => this.handleLocationResult(res, locationNameStr),
         error: (err: any) => console.error('Geocode error', err)
       });
    }
  }

  private handleLocationResult(res: any, formattedAddress: string) {
      let lat = null;
      let lng = null;

      if (res?.result?.geometry?.location) {
        lat = res.result.geometry.location.lat;
        lng = res.result.geometry.location.lng;
      } else if (res?.results?.[0]?.geometry?.location) {
        lat = res.results[0].geometry.location.lat;
        lng = res.results[0].geometry.location.lng;
      } else if (res?.geometry?.location) {
        lat = res.geometry.location.lat;
        lng = res.geometry.location.lng;
      } else if (res?.geocodingResults?.[0]?.geometry?.location) {
        lat = res.geocodingResults[0].geometry.location.lat;
        lng = res.geocodingResults[0].geometry.location.lng;
      } else if (res?.location?.lat) {
        lat = res.location.lat;
        lng = res.location.lng;
      } else if (res?.lat) {
        lat = res.lat;
        lng = res.lng;
      } else if (res?.data?.location?.lat) {
        lat = res.data.location.lat;
        lng = res.data.location.lng;
      } else if (res?.data?.lat) {
        lat = res.data.lat;
        lng = res.data.lng;
      } else if (res?.result?.lat && res?.result?.lng) {
        lat = res.result.lat;
        lng = res.result.lng;
      }

      let addr = formattedAddress || res?.result?.formattedAddress || res?.results?.[0]?.formattedAddress || res?.geocodingResults?.[0]?.formattedAddress || '';
      
      if (lat && lng && this.map) {
          this.map.flyTo([lat, lng], 17);
          this.updateSearchMarker(lat, lng, addr);
          this.locationSelected.emit({ name: addr, lat, lng, formattedAddress: addr });
      }
  }

  private updateSearchMarker(lat: number, lng: number, title?: string): void {
      if (!this.map) return;

      if (!this.searchMarker) {
          // Use a custom divIcon with PrimeIcons to avoid broken default image paths
          const icon = L.divIcon({
              className: 'custom-search-marker',
              html: `<i class="pi pi-map-marker" style="font-size: 2rem; color: #ef4444; text-shadow: 1px 1px 3px rgba(0,0,0,0.3);"></i>`,
              iconSize: [32, 32],
              iconAnchor: [16, 32],
              popupAnchor: [0, -32]
          });
          this.searchMarker = L.marker([lat, lng], { icon }).addTo(this.map);
      } else {
          this.searchMarker.setLatLng([lat, lng]);
      }

      if (title) {
          this.searchMarker.bindPopup(`<b>${title}</b>`);
      }
  }

  private renderCenterDot(layer: any): void {
    if (layer instanceof L.Circle) {
      const dot = L.circleMarker(layer.getLatLng(), { radius: 4, color: '#3388ff', fillColor: '#3388ff', fillOpacity: 1, weight: 1, interactive: false });
      this.centerMarkers.addLayer(dot);

      layer.on('drag', () => {
        dot.setLatLng(layer.getLatLng());
      });
      
      layer.on('edit', () => {
        dot.setLatLng(layer.getLatLng());
      });
    }
  }

  ngAfterViewInit(): void {
    this.initMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['initialPolygon'] && this.isInitialized) {
      this.loadInitialPolygon();
    }
    if ((changes['centerLat'] || changes['centerLng']) && this.isInitialized) {
      if (this.centerLat && this.centerLng) {
         this.updateSearchMarker(Number(this.centerLat), Number(this.centerLng), this.searchText);
      } else if (this.searchMarker && this.map) {
         this.searchMarker.remove();
         this.searchMarker = undefined;
      }
    }
  }

  ngOnDestroy(): void {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.map) {
      this.map.remove();
    }
  }

  drawTriangle(): void {
    if (!this.map || !this.drawControl) return;
    
    try {
      // Access the internal polygon handler from the draw control
      const drawToolbar = (Object.values((this.drawControl as any)._toolbars)[0] as any);
      const polygonTool = drawToolbar._modes.polygon.handler;
      
      polygonTool.enable();

      // Override addVertex to auto-finish after 3 points
      const originalAddVertex = polygonTool.addVertex;
      polygonTool.addVertex = function(latlng: any) {
        originalAddVertex.call(this, latlng);
        if (this._markers && this._markers.length === 3) {
          this._finishShape();
          // Restore original function for normal polygons
          polygonTool.addVertex = originalAddVertex;
        }
      };
    } catch (err) {
      console.error('Failed to trigger triangle tool', err);
    }
  }

  private initMap(): void {
    if (!this.mapContainer?.nativeElement || this.map) return;

    let initialCenter: [number, number] = [20.5937, 78.9629];
    let initialZoom = 5;

    if (this.centerLat && this.centerLng) {
      initialCenter = [Number(this.centerLat), Number(this.centerLng)];
      initialZoom = 17;
    }

    this.map = L.map(this.mapContainer.nativeElement, {
      center: initialCenter,
      zoom: initialZoom,
      scrollWheelZoom: true,
      zoomControl: true
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19
    }).addTo(this.map);

    this.map.addLayer(this.drawnItems);
    this.map.addLayer(this.centerMarkers);

    // Add North Arrow Control
    const NorthControl = L.Control.extend({
      options: { position: 'topright' },
      onAdd: function() {
        const div = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
        div.style.backgroundColor = 'white';
        div.style.width = '30px';
        div.style.height = '40px';
        div.style.display = 'flex';
        div.style.flexDirection = 'column';
        div.style.alignItems = 'center';
        div.style.justifyContent = 'center';
        div.style.cursor = 'default';
        div.title = 'North is always up';
        div.innerHTML = '<span style="color:#d32f2f; font-size:14px; font-weight:900; line-height:1; margin-top:2px;">N</span><span style="font-size:12px; color:#333; line-height:1; margin-top:-2px;">▲</span>';
        return div;
      }
    });
    this.map.addControl(new NorthControl());

    this.resizeObserver = new ResizeObserver(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    });
    this.resizeObserver.observe(this.mapContainer.nativeElement);

    if (!this.viewOnly) {
      this.drawControl = new L.Control.Draw({
        edit: {
          featureGroup: this.drawnItems,
          remove: true
        },
        draw: {
          polygon: this.allowedShapes.includes('polygon') ? { allowIntersection: true, showArea: true } : false,
          polyline: this.allowedShapes.includes('polyline') ? {} : false,
          circle: this.allowedShapes.includes('circle') ? {} : false,
          rectangle: this.allowedShapes.includes('rectangle') ? {} : false,
          marker: this.allowedShapes.includes('marker') ? {} : false,
          circlemarker: this.allowedShapes.includes('circlemarker') ? {} : false
        }
      });
      this.map.addControl(this.drawControl);

      this.map.on('draw:created', (e: any) => {
        // Clear existing to only allow one polygon at a time
        this.drawnItems.clearLayers();
        this.centerMarkers.clearLayers();
        const layer = e.layer;
        this.drawnItems.addLayer(layer);
        this.renderCenterDot(layer);
      });

      this.map.on('draw:edited', (e: any) => {
        this.centerMarkers.clearLayers();
        this.drawnItems.eachLayer((layer: any) => {
           this.renderCenterDot(layer);
        });
      });

      this.map.on('draw:deleted', (e: any) => {
        this.centerMarkers.clearLayers();
        this.drawnItems.eachLayer((layer: any) => {
           this.renderCenterDot(layer);
        });
      });

      // Inject the Triangle button into the main Leaflet Draw toolbar
      setTimeout(() => {
        if (this.allowedShapes.includes('triangle') && this.mapContainer) {
          const toolbar = this.mapContainer.nativeElement.querySelector('.leaflet-draw-toolbar-top');
          if (toolbar) {
            const a = document.createElement('a');
            a.href = 'javascript:void(0)';
            a.title = 'Draw a triangle';
            a.className = 'leaflet-draw-draw-polygon'; // Reuse polygon styling
            a.style.backgroundImage = 'none';
            a.innerHTML = '<span style="display:flex; align-items:center; justify-content:center; height:100%; font-size:12px; color:#464646;">▲</span>';
            a.onclick = (e) => {
              e.preventDefault();
              e.stopPropagation();
              this.drawTriangle();
            };
            toolbar.appendChild(a);
          }
        }
      }, 500);
    }

    this.isInitialized = true;
    this.loadInitialPolygon();
    
    if (this.centerLat && this.centerLng) {
      this.updateSearchMarker(Number(this.centerLat), Number(this.centerLng), this.searchText);
    }
    
    // Fix map rendering issues in modal
    setTimeout(() => {
      if (this.map) {
        this.map.invalidateSize();
      }
    }, 200);
  }

  private loadInitialPolygon(): void {
    if (!this.map) return;
    
    this.drawnItems.clearLayers();
    this.centerMarkers.clearLayers();
    
    if (this.initialPolygon) {
      try {
        let geoJsonData = this.initialPolygon;
      if (typeof this.initialPolygon === 'string') {
        geoJsonData = JSON.parse(this.initialPolygon);
      }

      // Handle circle loading (GeoJSON exports circles as Point with a radius property)
      const geoJsonLayer = L.geoJSON(geoJsonData, {
        pointToLayer: (feature, latlng) => {
          if (feature.properties && feature.properties.radius) {
            return L.circle(latlng, { radius: feature.properties.radius });
          }
          return L.marker(latlng);
        }
      });
        geoJsonLayer.eachLayer((layer: any) => {
          this.drawnItems.addLayer(layer);
          this.renderCenterDot(layer);
        });

        if (this.drawnItems.getBounds().isValid()) {
          // Delay fitBounds to ensure map has its correct dimensions after dialog animation
          setTimeout(() => {
            if (this.map) {
              this.map.fitBounds(this.drawnItems.getBounds());
            }
          }, 300);
        }
      } catch (err) {
        console.error('Failed to parse initial polygon data', err);
      }
    }
  }

  saveGeofence(): void {
    const layers = this.drawnItems.getLayers();
    if (layers.length === 0) {
      this.polygonChange.emit(null);
      return;
    }
    
    // Get the first drawn polygon layer
    const layer = layers[0] as any;
    if (layer.toGeoJSON) {
      const geoJson = layer.toGeoJSON();
      
      geoJson.properties = geoJson.properties || {};
      
      let shapeType = 'polygon';
      if (layer instanceof L.Circle) {
        shapeType = 'circle';
        geoJson.properties.radius = layer.getRadius();
      } else if (layer instanceof L.Rectangle) {
        shapeType = 'rectangle';
      } else if (layer instanceof L.Polygon) {
        const coords = geoJson.geometry?.coordinates?.[0];
        // In GeoJSON, a triangle's linear ring has 4 points (3 vertices + 1 closing point)
        if (coords && coords.length === 4) {
          shapeType = 'triangle';
        }
      } else if (layer instanceof L.Polyline) {
        shapeType = 'polyline';
      } else if (layer instanceof L.Marker) {
        shapeType = 'marker';
      }
      
      // Emit the raw GeoJSON and the separate shapeType
      this.polygonChange.emit({
         polygon: JSON.stringify(geoJson),
         shapeType: shapeType
      });
    }
  }

  clearGeofence(): void {
    this.drawnItems.clearLayers();
    this.centerMarkers.clearLayers();
    this.polygonChange.emit(null);
    this.clear.emit();
  }
}
