// Mirrors the printer responses described in API-doc.md.
// Fields that the firmware only sometimes returns are marked optional.

export type PrinterState =
  | "IDLE"
  | "BUSY"
  | "PRINTING"
  | "PAUSED"
  | "FINISHED"
  | "STOPPED"
  | "ERROR"
  | "ATTENTION"
  | "READY"
  | string;

export interface PrinterStatusPrinter {
  state: PrinterState;
  temp_bed?: number;
  target_bed?: number;
  temp_nozzle?: number;
  target_nozzle?: number;
  temp_heatbreak?: number;
  axis_z?: number;
  axis_x?: number;
  axis_y?: number;
  flow?: number;
  speed?: number;
  fan_hotend?: number;
  fan_print?: number;
  pressure_advance?: number;
  pressure_advance_smooth_time?: number;
  dialog_id?: number | string;
  filament?: string | { type?: string; color?: string; material?: string };
  temp_psu?: number;
  temp_ambient?: number;
  enclosure?: {
    temp?: number;
    fan_rpm?: number;
  };
  // CORE One firmware exposes chamber as an object (status_renderer.cpp:83).
  // Older/other variants may not emit the field at all.
  chamber?: {
    temp?: number;
    target_temp?: number;
    fan_1_rpm?: number;
    fan_2_rpm?: number;
    fan_pwm_target?: number;
    led_intensity?: number;
  };
}

export interface PrinterStatusJob {
  id?: number | string;
  progress?: number;
  time_remaining?: number;
  filament_change_in?: number;
  time_printing?: number;
}

export interface PrinterStatusStorage {
  path?: string;
  name?: string;
  read_only?: boolean;
}

export interface PrinterStatusTransfer {
  id?: number | string;
  time_transferring?: number;
  progress?: number;
  transferred?: number;
  display_name?: string;
}

export interface PrinterStatus {
  printer: PrinterStatusPrinter;
  job?: PrinterStatusJob;
  storage?: PrinterStatusStorage;
  transfer?: PrinterStatusTransfer;
}

export interface PrinterInfo {
  nozzle_diameter?: number;
  mmu?: boolean;
  serial?: string;
  hostname?: string;
  min_extrusion_temp?: number;
  [k: string]: unknown;
}

export interface StorageItem {
  path: string;
  name: string;
  type?: string;
  read_only?: boolean;
  available?: boolean;
}
export interface StorageList {
  storage_list: StorageItem[];
}

export interface FileRefs {
  icon?: string;
  thumbnail?: string;
  download?: string;
}

export interface FileEntry {
  name: string;
  display_name?: string;
  type: "FOLDER" | "FILE" | "PRINT_FILE" | string;
  ro?: boolean;
  m_timestamp?: number;
  size?: number;
  refs?: FileRefs;
  // metadata that the firmware may or may not include:
  printing_time?: number;
  estimated_print_time?: number;
  layer_height?: number;
  material?: string;
  children?: FileEntry[];
}

export interface FilesResponse extends FileEntry {}

export interface JobResponse {
  id: number | string;
  state?: string;
  progress?: number;
  time_remaining?: number;
  time_printing?: number;
  file?: FileEntry & { path?: string };
}

export interface TransferResponse {
  id?: number | string;
  progress?: number;
  transferred?: number;
  time_transferring?: number;
  to_print?: boolean;
  start_time?: number;
  size?: number;
  type?: string;
  display_name?: string;
}

export interface MeshStats {
  count: number;
  valid_count: number;
  min: number | null;
  max: number | null;
  range: number | null;
  mean: number | null;
  variance: number | null;
}

export interface MeshResponse {
  valid?: boolean;
  x_min: number;
  y_min: number;
  x_dist: number;
  y_dist: number;
  points_x: number;
  points_y: number;
  mesh: (number | null)[][];
  stats: MeshStats;
}

export interface PublicConfig {
  server: { port: number };
  printer: {
    name: string;
    host: string;
    username: string;
    has_password: boolean;
  };
  camera: { url: string };
  polling: { status_interval_seconds: number };
}

export interface ApiError {
  error: string;
  kind?: string;
  status_code?: number | null;
}
