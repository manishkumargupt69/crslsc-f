// src/app/core/ola-maps/ola-maps.config.ts

export const OLA_MAPS_CONFIG = {
  apiKey: '4x7VDkY21b4pOhhG6EPkljSQ5AnpptLGIrsRvE36',
  clientId: '82afe5c3-4148-4a99-930d-52336367232e',
  clientSecret: '180711a185d44cd388c42b988abb829c',

  baseUrl: 'https://api.olamaps.io',

  endpoints: {
    // Routing
    directions:              '/routing/v1/directions',
    directionsBasic:         '/routing/v1/directions/basic',
    distanceMatrix:          '/routing/v1/distanceMatrix',
    distanceMatrixBasic:     '/routing/v1/distanceMatrix/basic',
    routeOptimizer:          '/routing/v1/routeOptimizer',
    fleetPlanner:            '/routing/v1/fleetPlanner',
    // Roads
    snapToRoad:              '/routing/v1/snapToRoad',
    nearestRoads:            '/routing/v1/nearestRoads',
    speedLimits:             '/routing/v1/speedLimits',
    // Places
    autocomplete:            '/places/v1/autocomplete',
    placeDetails:            '/places/v1/details',
    placeDetailsAdvanced:    '/places/v1/details/advanced',
    nearbySearch:            '/places/v1/nearbysearch',
    nearbySearchAdvanced:    '/places/v1/nearbysearch/advanced',
    textSearch:              '/places/v1/textsearch',
    addressValidation:       '/places/v1/addressvalidation',
    placePhoto:              '/places/v1/photo',
    // Geocode
    geocode:                 '/places/v1/geocode',
    reverseGeocode:          '/places/v1/reverse-geocode',
    // Geofencing
    geofence:                '/places/v1/geofence',
    geofences:               '/places/v1/geofences',
    geofenceStatus:          '/places/v1/geofence/status',
    // Elevation
    elevation:               '/places/v1/elevation',
    // Tiles
    styles:                  '/tiles/vector/v1/styles.json',
    styleByName:             '/tiles/vector/v1/styles/{styleName}/style.json',
    staticMapCenter:         '/tiles/v1/styles/{styleName}/static/{lon},{lat},{zoom}/{width}x{height}.{format}',
    staticMapBbox:           '/tiles/v1/styles/{styleName}/static/{minx},{miny},{maxx},{maxy}/{width}x{height}.{format}',
    staticMapAuto:           '/tiles/v1/styles/{styleName}/static/auto/{width}x{height}.{format}',
    tiles3D:                 '/tiles/vector/v1/3dtiles/tileset.json',
    // Street View
    streetViewCoverage:      '/sli/v1/streetview/coverage',
    streetViewImageId:       '/sli/v1/streetview/imageId',
    streetViewMetadata:      '/sli/v1/streetview/metadata',
  }
} as const;