// src/app/core/ola-maps/ola-maps.service.ts

import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { OLA_MAPS_CONFIG } from './ola-maps.config';

export interface OlaLatLng {
  lat: number;
  lng: number;
}

export interface OlaDirectionsRequest {
  origin: string;
  destination: string;
  waypoints?: string[];
  mode?: 'driving' | 'walking' | 'bike' | 'auto';
  alternatives?: boolean;
  steps?: boolean;
  overview?: 'full' | 'simplified' | 'false';
  language?: string;
  trafficMetadata?: boolean;
  routePreference?: 'fastest' | 'shortest';
  requestId?: string;
  correlationId?: string;
}

export interface OlaDistanceMatrixRequest {
  origins: string[];
  destinations: string[];
  mode?: 'driving' | 'walking' | 'bike' | 'auto';
  routePreference?: 'fastest' | 'shortest';
}

export interface OlaAutocompleteRequest {
  input: string;
  location?: string;
  radius?: number;
  strictbounds?: boolean;
  language?: string;
  types?: string;
}

export interface OlaGeocodeRequest {
  address: string;
  language?: string;
}

export interface OlaReverseGeocodeRequest {
  latlng: string;
  language?: string;
}

export interface OlaNearbySearchRequest {
  location: string;
  radius?: number;
  type?: string;
  language?: string;
  withCentroid?: boolean;
  rankby?: 'popular' | 'distance';
  limit?: number;
}

export interface OlaTextSearchRequest {
  query: string;
  location?: string;
  radius?: number;
  types?: string;
  size?: number;
}

export interface OlaSnapToRoadRequest {
  points: string;
  enhancePath?: boolean;
}

export interface OlaNearestRoadsRequest {
  points: string;
  radius?: number;
  mode?: 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT';
}

export interface OlaSpeedLimitsRequest {
  points: string;
  snapStrategy?: 'snaptoroad' | 'nearestroad';
}

export interface OlaRouteOptimizerRequest {
  locations: string[];
  source?: 'first' | 'any';
  destination?: 'last' | 'any';
  roundTrip?: boolean;
  mode?: 'driving' | 'walking' | 'bike' | 'auto';
  steps?: boolean;
  overview?: 'full' | 'simplified' | 'false';
  language?: string;
  trafficMetadata?: boolean;
  routePreference?: 'fastest' | 'shortest';
}

export interface OlaGeofenceCreateRequest {
  name: string;
  type: 'circle' | 'polygon';
  radius?: number;
  coordinates: number[][];
  status?: 'active' | 'inactive';
  projectId: string;
}

export interface OlaGeofencesListRequest {
  page: number;
  size: number;
  projectId: string;
}

export interface OlaElevationRequest {
  location: string;
}

export interface OlaMultiElevationRequest {
  locations: string[];
}

export interface OlaStaticMapCenterRequest {
  styleName?: string;
  lat: number;
  lon: number;
  zoom: number;
  width: number;
  height: number;
  format?: 'png' | 'jpg';
  markers?: string[];
  path?: string;
}

export interface OlaStaticMapBboxRequest {
  styleName?: string;
  minx: number;
  miny: number;
  maxx: number;
  maxy: number;
  width: number;
  height: number;
  format?: 'png' | 'jpg';
  markers?: string[];
  path?: string;
}

export interface OlaStaticMapAutoRequest {
  styleName?: string;
  width: number;
  height: number;
  format?: 'png' | 'jpg';
  path: string;
  markers?: string[];
}

export interface OlaStreetViewCoverageRequest {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export interface OlaStreetViewImageIdRequest {
  lat: number;
  lon: number;
  radius?: number;
}

@Injectable({ providedIn: 'root' })
export class OlaMapsService {
  private http = inject(HttpClient);
  private cfg = OLA_MAPS_CONFIG;

  private url(endpoint: string): string {
    return `${this.cfg.baseUrl}${endpoint}`;
  }

  private authParams(extra: Record<string, any> = {}): HttpParams {
    let params = new HttpParams().set('api_key', this.cfg.apiKey);
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null) {
        if (Array.isArray(v)) {
          v.forEach(item => (params = params.append(k, item)));
        } else {
          params = params.set(k, String(v));
        }
      }
    });
    return params;
  }

  private requestHeaders(requestId?: string, correlationId?: string): HttpHeaders {
    const resolvedRequestId = requestId || this.createRequestId();
    return new HttpHeaders({
      Accept: 'application/json',
      'x-request-id': resolvedRequestId,
      'x-correlation-id': correlationId || resolvedRequestId,
    });
  }

  private createRequestId(): string {
    const cryptoRef = globalThis.crypto;
    if (cryptoRef?.randomUUID) {
      return cryptoRef.randomUUID();
    }
    return `ola-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  // ── Routing ──────────────────────────────────────────────────────────────

  getDirections(req: OlaDirectionsRequest): Observable<any> {
    const waypoints = this.withBoundaryWaypoints(req.origin, req.waypoints || [], req.destination);
    const params = this.authParams({
      origin:           req.origin,
      destination:      req.destination,
      waypoints:        waypoints.join('|'),
      mode:             req.mode             ?? 'driving',
      alternatives:     req.alternatives     ?? false,
      steps:            req.steps            ?? true,
      overview:         req.overview         ?? 'full',
      language:         req.language         ?? 'en',
      traffic_metadata: req.trafficMetadata  ?? false,
      route_preference: req.routePreference  ?? 'fastest',
    });
    return this.http.post(this.url(this.cfg.endpoints.directions), null, {
      headers: this.requestHeaders(req.requestId, req.correlationId),
      params
    });
  }

  private withBoundaryWaypoints(origin: string, waypoints: string[], destination: string): string[] {
    const normalizedWaypoints = [...waypoints];
    if (normalizedWaypoints[0] !== origin) {
      normalizedWaypoints.unshift(origin);
    }
    if (normalizedWaypoints[normalizedWaypoints.length - 1] !== destination) {
      normalizedWaypoints.push(destination);
    }
    return normalizedWaypoints;
  }

  getDirectionsBasic(req: OlaDirectionsRequest): Observable<any> {
    const params = this.authParams({
      origin:           req.origin,
      destination:      req.destination,
      waypoints:        req.waypoints?.join('|'),
      alternatives:     req.alternatives    ?? false,
      steps:            req.steps           ?? true,
      overview:         req.overview        ?? 'full',
      language:         req.language        ?? 'en',
      route_preference: req.routePreference ?? 'fastest',
    });
    return this.http.post(this.url(this.cfg.endpoints.directionsBasic), null, { params });
  }

  getDistanceMatrix(req: OlaDistanceMatrixRequest): Observable<any> {
    const params = this.authParams({
      origins:          req.origins.join('|'),
      destinations:     req.destinations.join('|'),
      mode:             req.mode             ?? 'driving',
      route_preference: req.routePreference  ?? 'fastest',
    });
    return this.http.get(this.url(this.cfg.endpoints.distanceMatrix), { params });
  }

  getDistanceMatrixBasic(req: OlaDistanceMatrixRequest): Observable<any> {
    const params = this.authParams({
      origins:          req.origins.join('|'),
      destinations:     req.destinations.join('|'),
      route_preference: req.routePreference ?? 'fastest',
    });
    return this.http.get(this.url(this.cfg.endpoints.distanceMatrixBasic), { params });
  }

  optimizeRoute(req: OlaRouteOptimizerRequest): Observable<any> {
    const params = this.authParams({
      locations:        req.locations.join('|'),
      source:           req.source            ?? 'first',
      destination:      req.destination       ?? 'last',
      round_trip:       req.roundTrip         ?? false,
      mode:             req.mode              ?? 'driving',
      steps:            req.steps             ?? true,
      overview:         req.overview          ?? 'full',
      language:         req.language          ?? 'en',
      traffic_metadata: req.trafficMetadata   ?? false,
      route_preference: req.routePreference   ?? 'fastest',
    });
    return this.http.post(this.url(this.cfg.endpoints.routeOptimizer), null, { params });
  }

  planFleet(file: File, strategy: 'optimal' | 'fair', routePreference: 'fastest' | 'shortest' = 'fastest'): Observable<any> {
    const formData = new FormData();
    formData.append('input', file);
    const params = this.authParams({ strategy, route_preference: routePreference });
    return this.http.post(this.url(this.cfg.endpoints.fleetPlanner), formData, { params });
  }

  // ── Roads ─────────────────────────────────────────────────────────────────

  snapToRoad(req: OlaSnapToRoadRequest): Observable<any> {
    const params = this.authParams({
      points:      req.points,
      enhancePath: req.enhancePath ?? false,
    });
    return this.http.get(this.url(this.cfg.endpoints.snapToRoad), { params });
  }

  nearestRoads(req: OlaNearestRoadsRequest): Observable<any> {
    const params = this.authParams({
      points: req.points,
      radius: req.radius ?? 500,
      mode:   req.mode   ?? 'DRIVING',
    });
    return this.http.get(this.url(this.cfg.endpoints.nearestRoads), { params });
  }

  speedLimits(req: OlaSpeedLimitsRequest): Observable<any> {
    const params = this.authParams({
      points:       req.points,
      snapStrategy: req.snapStrategy ?? 'snaptoroad',
    });
    return this.http.get(this.url(this.cfg.endpoints.speedLimits), { params });
  }

  // ── Places ───────────────────────────────────────────────────────────────

  autocomplete(req: OlaAutocompleteRequest): Observable<any> {
    const params = this.authParams({
      input:        req.input,
      location:     req.location,
      radius:       req.radius,
      strictbounds: req.strictbounds ?? false,
      language:     req.language     ?? 'en',
      types:        req.types,
    });
    return this.http.get(this.url(this.cfg.endpoints.autocomplete), { params });
  }

  geocode(req: OlaGeocodeRequest): Observable<any> {
    const params = this.authParams({
      address:  req.address,
      language: req.language ?? 'English',
    });
    return this.http.get(this.url(this.cfg.endpoints.geocode), { params });
  }

  reverseGeocode(req: OlaReverseGeocodeRequest): Observable<any> {
    const params = this.authParams({
      latlng:   req.latlng,
      language: req.language ?? 'en',
    });
    return this.http.get(this.url(this.cfg.endpoints.reverseGeocode), { params });
  }

  getPlaceDetails(placeId: string, language = 'en'): Observable<any> {
    const params = this.authParams({ place_id: placeId, language });
    return this.http.get(this.url(this.cfg.endpoints.placeDetails), { params });
  }

  getPlaceDetailsAdvanced(placeId: string, language = 'en'): Observable<any> {
    const params = this.authParams({ place_id: placeId, language });
    return this.http.get(this.url(this.cfg.endpoints.placeDetailsAdvanced), { params });
  }

  nearbySearch(req: OlaNearbySearchRequest): Observable<any> {
    const params = this.authParams({
      location:     req.location,
      types:        req.type,
      language:     req.language     ?? 'en',
      radius:       req.radius       ?? 10000,
      withCentroid: req.withCentroid ?? false,
      rankBy:       req.rankby       ?? 'popular',
      limit:        req.limit        ?? 5,
    });
    return this.http.get(this.url(this.cfg.endpoints.nearbySearch), { params });
  }

  nearbySearchAdvanced(req: OlaNearbySearchRequest): Observable<any> {
    const params = this.authParams({
      location:     req.location,
      types:        req.type,
      language:     req.language     ?? 'en',
      radius:       req.radius       ?? 10000,
      withCentroid: req.withCentroid ?? false,
      rankBy:       req.rankby       ?? 'popular',
      limit:        req.limit        ?? 5,
    });
    return this.http.get(this.url(this.cfg.endpoints.nearbySearchAdvanced), { params });
  }

  textSearch(req: OlaTextSearchRequest): Observable<any> {
    const params = this.authParams({
      input:    req.query,
      location: req.location,
      radius:   req.radius ?? 5000,
      types:    req.types,
      size:     req.size   ?? 5,
    });
    return this.http.get(this.url(this.cfg.endpoints.textSearch), { params });
  }

  validateAddress(address: string): Observable<any> {
    const params = this.authParams({ address });
    return this.http.get(this.url(this.cfg.endpoints.addressValidation), { params });
  }

  getPlacePhoto(photoReference: string): Observable<any> {
    const params = this.authParams({ photo_reference: photoReference });
    return this.http.get(this.url(this.cfg.endpoints.placePhoto), { params });
  }

  // ── Geofencing ────────────────────────────────────────────────────────────

  createGeofence(req: OlaGeofenceCreateRequest): Observable<any> {
    const params = this.authParams();
    return this.http.post(this.url(this.cfg.endpoints.geofence), req, { params });
  }

  updateGeofence(id: string, req: OlaGeofenceCreateRequest): Observable<any> {
    const params = this.authParams();
    return this.http.put(`${this.url(this.cfg.endpoints.geofence)}/${id}`, req, { params });
  }

  getGeofence(id: string): Observable<any> {
    const params = this.authParams();
    return this.http.get(`${this.url(this.cfg.endpoints.geofence)}/${id}`, { params });
  }

  deleteGeofence(id: string): Observable<any> {
    const params = this.authParams();
    return this.http.delete(`${this.url(this.cfg.endpoints.geofence)}/${id}`, { params });
  }

  listGeofences(req: OlaGeofencesListRequest): Observable<any> {
    const params = this.authParams({
      page:      req.page,
      size:      req.size,
      projectId: req.projectId,
    });
    return this.http.get(this.url(this.cfg.endpoints.geofences), { params });
  }

  getGeofenceStatus(geofenceId: string, coordinates: string): Observable<any> {
    const params = this.authParams({ geofenceId, coordinates });
    return this.http.get(this.url(this.cfg.endpoints.geofenceStatus), { params });
  }

  // ── Elevation ─────────────────────────────────────────────────────────────

  getElevation(req: OlaElevationRequest): Observable<any> {
    const params = this.authParams({ location: req.location });
    return this.http.get(this.url(this.cfg.endpoints.elevation), { params });
  }

  getMultiElevation(req: OlaMultiElevationRequest): Observable<any> {
    const params = this.authParams();
    return this.http.post(this.url(this.cfg.endpoints.elevation), { locations: req.locations }, { params });
  }

  // ── Map Tiles ─────────────────────────────────────────────────────────────

  getAllStyles(): Observable<any> {
    const params = this.authParams();
    return this.http.get(this.url(this.cfg.endpoints.styles), { params });
  }

  getStyleByName(styleName: string): Observable<any> {
    const endpoint = this.cfg.endpoints.styleByName.replace('{styleName}', styleName);
    const params = this.authParams();
    return this.http.get(this.url(endpoint), { params });
  }

  getTileUrl(styleName = 'default-light-standard'): string {
    return `${this.cfg.baseUrl}/tiles/vector/v1/styles/${styleName}/{z}/{x}/{y}.pbf?api_key=${this.cfg.apiKey}`;
  }

  getStaticMapUrl(req: OlaStaticMapCenterRequest): string {
    const styleName = req.styleName ?? 'default-light-standard';
    const format    = req.format    ?? 'png';
    let path = this.cfg.endpoints.staticMapCenter
      .replace('{styleName}', styleName)
      .replace('{lon}',    String(req.lon))
      .replace('{lat}',    String(req.lat))
      .replace('{zoom}',   String(req.zoom))
      .replace('{width}',  String(req.width))
      .replace('{height}', String(req.height))
      .replace('{format}', format);
    let url = `${this.cfg.baseUrl}${path}?api_key=${this.cfg.apiKey}`;
    req.markers?.forEach(m => (url += `&marker=${encodeURIComponent(m)}`));
    if (req.path) url += `&path=${encodeURIComponent(req.path)}`;
    return url;
  }

  getStaticMapBboxUrl(req: OlaStaticMapBboxRequest): string {
    const styleName = req.styleName ?? 'default-light-standard';
    const format    = req.format    ?? 'png';
    let path = this.cfg.endpoints.staticMapBbox
      .replace('{styleName}', styleName)
      .replace('{minx}',   String(req.minx))
      .replace('{miny}',   String(req.miny))
      .replace('{maxx}',   String(req.maxx))
      .replace('{maxy}',   String(req.maxy))
      .replace('{width}',  String(req.width))
      .replace('{height}', String(req.height))
      .replace('{format}', format);
    let url = `${this.cfg.baseUrl}${path}?api_key=${this.cfg.apiKey}`;
    req.markers?.forEach(m => (url += `&marker=${encodeURIComponent(m)}`));
    if (req.path) url += `&path=${encodeURIComponent(req.path)}`;
    return url;
  }

  getStaticMapAutoUrl(req: OlaStaticMapAutoRequest): string {
    const styleName = req.styleName ?? 'default-light-standard';
    const format    = req.format    ?? 'png';
    let path = this.cfg.endpoints.staticMapAuto
      .replace('{styleName}', styleName)
      .replace('{width}',  String(req.width))
      .replace('{height}', String(req.height))
      .replace('{format}', format);
    let url = `${this.cfg.baseUrl}${path}?api_key=${this.cfg.apiKey}&path=${encodeURIComponent(req.path)}`;
    req.markers?.forEach(m => (url += `&marker=${encodeURIComponent(m)}`));
    return url;
  }

  get3DTileset(): Observable<any> {
    const params = this.authParams();
    return this.http.get(this.url(this.cfg.endpoints.tiles3D), { params });
  }

  // ── Street View ───────────────────────────────────────────────────────────

  getStreetViewCoverage(req: OlaStreetViewCoverageRequest): Observable<any> {
    const params = this.authParams({
      xMin: req.xMin,
      yMin: req.yMin,
      xMax: req.xMax,
      yMax: req.yMax,
    });
    return this.http.get(this.url(this.cfg.endpoints.streetViewCoverage), { params });
  }

  getStreetViewImageId(req: OlaStreetViewImageIdRequest): Observable<any> {
    const params = this.authParams({
      lat:    req.lat,
      lon:    req.lon,
      radius: req.radius,
    });
    return this.http.get(this.url(this.cfg.endpoints.streetViewImageId), { params });
  }

  getStreetViewMetadata(imageId: string): Observable<any> {
    const params = this.authParams({ imageId });
    return this.http.get(this.url(this.cfg.endpoints.streetViewMetadata), { params });
  }
}
