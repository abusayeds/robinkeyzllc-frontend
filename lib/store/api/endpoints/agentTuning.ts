export type TuningJson =
  | number
  | string
  | boolean
  | null
  | TuningJson[]
  | { [k: string]: TuningJson };
