// src/leaflet-extensions.d.ts
// ─────────────────────────────────────────────────────────────────────────────
// Extends the Leaflet type definitions to include the MarkerCluster plugin.
// Without this file, TypeScript will throw errors like:
//   "Property 'markerClusterGroup' does not exist on type 'typeof import leaflet'"
// ─────────────────────────────────────────────────────────────────────────────

import * as L from 'leaflet';

declare module 'leaflet' {

  // ─── Factory function added by the plugin
  function markerClusterGroup(options?: MarkerClusterGroupOptions): MarkerClusterGroup;

  // ─── Options you can pass to markerClusterGroup()
  interface MarkerClusterGroupOptions {
    /** Max radius of each cluster circle in pixels. Default: 80 */
    maxClusterRadius?: number;

    /** Zoom level at which clustering is disabled (individual markers show). Default: none */
    disableClusteringAtZoom?: number;

    /** Load markers in batches to avoid browser freeze with large datasets */
    chunkedLoading?: boolean;

    /** When max zoom reached, spread markers in a spider pattern */
    spiderfyOnMaxZoom?: boolean;

    /** Custom function to create the cluster icon */
    iconCreateFunction?: (cluster: MarkerCluster) => Icon | DivIcon;

    /** Show count label on cluster. Default: true */
    showCoverageOnHover?: boolean;

    /** Zoom in when cluster is clicked. Default: true */
    zoomToBoundsOnClick?: boolean;
  }

  // ─── The cluster group layer returned by markerClusterGroup()
  interface MarkerClusterGroup extends FeatureGroup {
    addLayer(layer: Layer): this;
    removeLayer(layer: Layer): this;
    clearLayers(): this;
    hasLayer(layer: Layer): boolean;
    getChildCount(): number;
    getAllChildMarkers(): Marker[];
    refreshClusters(): this;
  }

  // ─── Represents a single cluster (used in iconCreateFunction callback)
  interface MarkerCluster extends Marker {
    getChildCount(): number;
    getAllChildMarkers(): Marker[];
    getLatLng(): LatLng;
  }
}