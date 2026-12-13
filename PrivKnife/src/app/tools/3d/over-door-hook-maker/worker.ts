import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateOverDoorHookMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateOverDoorHookParts,
  validateOverDoorOptions,
} from './engine';
import { OverDoorHookOptions } from './types';

export const handleOverDoorHookWorkerMessage = makeWorkshopHandler<OverDoorHookOptions>({
  validate: validateOverDoorOptions,
  generate: generateOverDoorHookParts,
  metrics: calculateOverDoorHookMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleOverDoorHookWorkerMessage);
