import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateHoseAdapterMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateHoseAdapterParts,
  validateHoseAdapterOptions,
} from './engine';
import { HosePipeAdapterOptions } from './types';

export const handleHoseAdapterWorkerMessage = makeWorkshopHandler<HosePipeAdapterOptions>({
  validate: validateHoseAdapterOptions,
  generate: generateHoseAdapterParts,
  metrics: calculateHoseAdapterMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleHoseAdapterWorkerMessage);
