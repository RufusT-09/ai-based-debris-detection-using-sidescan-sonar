export type ObjectClassification = 'Man-Made' | 'Natural' | 'Unknown' | 'Acoustic Artifact';

export type HumanReviewStatus = 'Pending' | 'Confirmed Man-Made' | 'Confirmed Natural' | 'Uncertain';

export interface BoundingBox {
  x_min: number; // 0 to 1
  y_min: number;
  x_max: number;
  y_max: number;
}

export interface SonarDetection {
  object_id: number;
  classification: ObjectClassification;
  object_category: string;
  man_made_confidence: number; // 0 to 100
  description: string;
  reasoning: string;
  bounding_box?: BoundingBox;
  human_verification_required: boolean;
  human_review?: HumanReviewStatus;
  human_review_notes?: string;
}

export type GeoSource = 'manual' | 'csv' | 'exif' | 'batch-default';

export type CoordinateFormat = 'dd' | 'dms';

export interface GeoLocation {
  latitude: number; // -90 to 90
  longitude: number; // -180 to 180
  altitudeM?: number;
  depthM?: number;
  recordedAt?: string; // ISO 8601
  source: GeoSource;
}

/**
 * Geographic bounds covered by a sonar image in decimal degrees.
 * Used ONLY for approximate north-up linear interpolation of detection boxes.
 */
export interface GeoExtent {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface SonarAnalysisResult {
  id: string;
  image_name: string;
  relative_path?: string;
  batch_id?: string;
  batch_name?: string;
  timestamp: string;
  image_data_url: string;
  dimensions: { width: number; height: number };
  file_size_bytes: number;
  image_summary: string;
  overall_classification: string;
  overall_man_made_confidence: number;
  total_detected_objects: number;
  human_verification_required: boolean;
  detections: SonarDetection[];
  limitations: string[];
  model_used: string;
  processing_time_ms?: number;
  geo?: GeoLocation;
  geoExtent?: GeoExtent;
}

export type BulkQueueItemStatus = 'queued' | 'analyzing' | 'completed' | 'error';

export interface BulkQueueItem {
  id: string;
  fileName: string;
  relativePath: string;
  sizeBytes: number;
  mimeType: string;
  file?: File;
  sampleSrc?: string;
  previewUrl?: string;
  width: number;
  height: number;
  status: BulkQueueItemStatus;
  error?: string;
  result?: SonarAnalysisResult;
  peakManMadeConfidence: number;
  orderIndex: number;
  geo?: GeoLocation;
}

export interface SonarSettings {
  model: string;
  highConfidenceThreshold: number; // default 80
  moderateConfidenceThreshold: number; // default 60
  uncertainThreshold: number; // default 40
  colorPalette: 'default' | 'grayscale' | 'cyan' | 'inverted';
  showBoundingBoxes: boolean;
  theme: 'dark' | 'light';
  coordinateFormat?: CoordinateFormat; // default 'dd' (decimal degrees)
}

export interface SampleSonarItem {
  id: string;
  title: string;
  description: string;
  targetExpectation: string;
  src: string;
}
