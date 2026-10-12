export type WheelSide = 'Left' | 'Right';
export type WheelPart = 'Inner' | 'Outer';

export interface TyreStatusMeta {
  cssClass: string;
  label: string;
  legendColor: string;
}

export interface GenericPositionView {
  code: string;
  label: string;
  side: WheelSide;
  wheel?: WheelPart;
  tyre: any;
  statusMeta: TyreStatusMeta;
}

export interface SteeringAxleView {
  axleCode: string;
  label: string;
  left: GenericPositionView;
  right: GenericPositionView;
}

export interface DualAxleView {
  axleCode: string;
  unit: 'Tractor' | 'Trailer';
  label: string;
  leftOuter: GenericPositionView | null;
  leftInner: GenericPositionView | null;
  rightInner: GenericPositionView | null;
  rightOuter: GenericPositionView | null;
}

export interface StepneyView {
  slotKey?: string;
  label: string;
  tyre: any;
  statusMeta: TyreStatusMeta;
}

export interface StepneyColumn {
  left: StepneyView;
  right: StepneyView | null;
}

export interface TyreClickEvent {
  tyre: any;
  positionCode: string;
  positionLabel: string;
}

