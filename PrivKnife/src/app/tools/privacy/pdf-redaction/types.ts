export type RedactionColor = 'black' | 'white';

export type RedactionInteractionMode = 'draw' | 'pan';

export interface RedactionBox {
  id: string;
  x: number; // In PDF points from bottom-left
  y: number;
  width: number;
  height: number;
  color: RedactionColor;
}

export interface PageRedaction {
  pageIndex: number;
  boxes: RedactionBox[];
}

export interface RedactionPageInfo {
  pageIndex: number;
  displayNumber: number;
  width: number;
  height: number;
  previewUrl?: string;
}

export interface RedactionDocument {
  id: string;
  name: string;
  pageCount: number;
  pages: RedactionPageInfo[];
  buffer: ArrayBuffer;
  isEncrypted?: boolean;
}

export interface RedactionPreviewResult {
  url: string;
  width: number;
  height: number;
  isObjectUrl?: boolean;
}

export interface RedactionProgressEvent {
  currentPage: number;
  totalPages: number;
  percent: number;
}

export interface SanitizationOptions {
  stripMetadata?: boolean;
  flattenRaster?: boolean;
}

export type RedactionWorkerRequest = {
  buffer: ArrayBuffer;
  redactions: PageRedaction[];
};

export type RedactionWorkerResponse =
  | { type: 'progress'; currentPage: number; totalPages: number; percent: number }
  | { type: 'complete'; bytes: Uint8Array<ArrayBuffer> }
  | { type: 'error'; error: string };
