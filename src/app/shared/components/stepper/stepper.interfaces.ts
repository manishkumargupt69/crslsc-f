export interface StepItem {
  label: string;
  icon?: string;
}

/**
 * Payload emitted by AppStepperComponent's `stepChange` output.
 *
 * The parent must call `proceed(true)` to allow navigation to `to`,
 * or `proceed(false)` to keep the user on `from`.
 */
export interface StepChangeEvent {
  from: number;
  to: number;
  /**
   * Callback to confirm or cancel the requested navigation.
   * @param ok Pass `true` to allow moving to `to`; `false` to stay on `from`.
   */
  proceed: (ok: boolean) => void;
}
