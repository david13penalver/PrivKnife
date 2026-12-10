import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateTabletopMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateTabletopParts,
  validateTabletopOptions,
} from './engine';
import { TabletopCardDiceOptions } from './types';

export const handleTabletopWorkerMessage = makeWorkshopHandler<TabletopCardDiceOptions>({
  validate: validateTabletopOptions,
  generate: generateTabletopParts,
  metrics: calculateTabletopMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleTabletopWorkerMessage);
