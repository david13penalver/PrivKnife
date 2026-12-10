import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateMultiboardMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateMultiboardParts,
  validateMultiboardOptions,
} from './engine';
import { MultiboardOptions } from './types';

export const handleMultiboardWorkerMessage = makeWorkshopHandler<MultiboardOptions>({
  validate: validateMultiboardOptions,
  generate: generateMultiboardParts,
  metrics: calculateMultiboardMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleMultiboardWorkerMessage);
