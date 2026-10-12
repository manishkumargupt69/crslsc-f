// TEMPORARY seed data. Once the "Vehicle Configuration Master" is built on the backend,
// replace VEHICLE_CONFIGURATIONS with an API-fetched array of the same shape below —
// nothing else in the component needs to change.

export type AxleType = 'Steering' | 'Drive' | 'Trailer';
export type AxleUnit = 'Tractor' | 'Trailer';
export type WheelSequence = 'Single' | 'Dual';
export type WheelSide = 'Left' | 'Right';
export type WheelPart = 'Inner' | 'Outer';

export interface WheelPositionCode {
  code: string;             // e.g. 'SL', 'D1LI'
  side: WheelSide;
  wheel?: WheelPart;        // absent when wheelSequence === 'Single'
}

export interface AxleGroupDefinition {
  axleCode: string;         // e.g. 'S', 'S1', 'D1', 'T2'
  axleType: AxleType;
  unit: AxleUnit;
  wheelSequence: WheelSequence;
  positions: WheelPositionCode[];
}

export interface VehicleConfigurationDefinition {
  configCode: string;
  name: string;
  totalTyresWithoutStepney: number;
  axleGroups: AxleGroupDefinition[];
}

export function steeringAxle(axleCode: string): AxleGroupDefinition {
  const suffix = axleCode.replace(/^S/, ''); // '' for 'S', '1' for 'S1', '2' for 'S2'
  return {
    axleCode,
    axleType: 'Steering',
    unit: 'Tractor',
    wheelSequence: 'Single',
    positions: [
      { code: `S${suffix}L`, side: 'Left' },
      { code: `S${suffix}R`, side: 'Right' }
    ]
  };
}

export function dualAxle(axleCode: string, axleType: 'Drive' | 'Trailer', unit: AxleUnit): AxleGroupDefinition {
  return {
    axleCode,
    axleType,
    unit,
    wheelSequence: 'Dual',
    positions: [
      { code: `${axleCode}LI`, side: 'Left', wheel: 'Inner' },
      { code: `${axleCode}LO`, side: 'Left', wheel: 'Outer' },
      { code: `${axleCode}RI`, side: 'Right', wheel: 'Inner' },
      { code: `${axleCode}RO`, side: 'Right', wheel: 'Outer' }
    ]
  };
}

export const VEHICLE_CONFIGURATIONS: VehicleConfigurationDefinition[] = [
  {
    configCode: '6W',
    name: '6-Wheeler (4x2)',
    totalTyresWithoutStepney: 6,
    axleGroups: [
      steeringAxle('S'),
      dualAxle('D1', 'Drive', 'Tractor')
    ]
  },
  {
    configCode: '10W',
    name: '10-Wheeler (6x4)',
    totalTyresWithoutStepney: 10,
    axleGroups: [
      steeringAxle('S'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor')
    ]
  },
  {
    configCode: '12W',
    name: '12-Wheeler (8x4)',
    totalTyresWithoutStepney: 12,
    axleGroups: [
      steeringAxle('S1'),
      steeringAxle('S2'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor')
    ]
  },
  {
    configCode: '14W',
    name: '14-Wheeler',
    totalTyresWithoutStepney: 14,
    axleGroups: [
      steeringAxle('S'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor'),
      dualAxle('D3', 'Drive', 'Tractor')
    ]
  },
  {
    configCode: '16W',
    name: '16-Wheeler',
    totalTyresWithoutStepney: 16,
    axleGroups: [
      steeringAxle('S1'),
      steeringAxle('S2'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor'),
      dualAxle('D3', 'Drive', 'Tractor')
    ]
  },
  {
    configCode: '18W',
    name: '18-Wheeler Tractor-Trailer',
    totalTyresWithoutStepney: 18,
    axleGroups: [
      steeringAxle('S'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor'),
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer')
    ]
  },
  {
    configCode: '22W',
    name: '22-Wheeler',
    totalTyresWithoutStepney: 22,
    axleGroups: [
      steeringAxle('S'),
      dualAxle('D1', 'Drive', 'Tractor'),
      dualAxle('D2', 'Drive', 'Tractor'),
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer'),
      dualAxle('T3', 'Trailer', 'Trailer')
    ]
  }
];

export const ALL_WHEELER_CONFIG: VehicleConfigurationDefinition = {
  configCode: 'ALL_WHEELER',
  name: 'All-Wheeler Full Vehicle (34 Positions)',
  totalTyresWithoutStepney: 28,
  axleGroups: [
    steeringAxle('S1'),
    steeringAxle('S2'),
    dualAxle('D1', 'Drive', 'Tractor'),
    dualAxle('D2', 'Drive', 'Tractor'),
    dualAxle('D3', 'Drive', 'Tractor'),
    dualAxle('T1', 'Trailer', 'Trailer'),
    dualAxle('T2', 'Trailer', 'Trailer'),
    dualAxle('T3', 'Trailer', 'Trailer')
  ]
};

export const TRAILER_CONFIGURATIONS: VehicleConfigurationDefinition[] = [
  {
    configCode: '4W_TRAILER',
    name: '4-Wheeler Trailer (1 Axle)',
    totalTyresWithoutStepney: 4,
    axleGroups: [
      dualAxle('T1', 'Trailer', 'Trailer')
    ]
  },
  {
    configCode: '8W_TRAILER',
    name: '8-Wheeler Trailer (2 Axles)',
    totalTyresWithoutStepney: 8,
    axleGroups: [
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer')
    ]
  },
  {
    configCode: '12W_TRAILER',
    name: '12-Wheeler Trailer (3 Axles)',
    totalTyresWithoutStepney: 12,
    axleGroups: [
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer'),
      dualAxle('T3', 'Trailer', 'Trailer')
    ]
  },
  {
    configCode: '16W_TRAILER',
    name: '16-Wheeler Trailer (4 Axles)',
    totalTyresWithoutStepney: 16,
    axleGroups: [
      dualAxle('T1', 'Trailer', 'Trailer'),
      dualAxle('T2', 'Trailer', 'Trailer'),
      dualAxle('T3', 'Trailer', 'Trailer'),
      dualAxle('T4', 'Trailer', 'Trailer')
    ]
  }
];