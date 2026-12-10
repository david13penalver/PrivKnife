import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateDisplayStandMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateDisplayStandParts,
  validateDisplayStandOptions,
} from './engine';
import { DisplayStandMiniBaseOptions } from './types';

export const handleDisplayStandWorkerMessage = makeWorkshopHandler<DisplayStandMiniBaseOptions>({
  validate: validateDisplayStandOptions,
  generate: generateDisplayStandParts,
  metrics: calculateDisplayStandMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleDisplayStandWorkerMessage);
