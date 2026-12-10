import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateFilamentSwatchMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateFilamentSwatchParts,
  validateFilamentSwatchOptions,
} from './engine';
import { FilamentSwatchOptions } from './types';

export const handleFilamentSwatchWorkerMessage = makeWorkshopHandler<FilamentSwatchOptions>({
  validate: (options) => {
    const errors = validateFilamentSwatchOptions(options);
    return errors.length > 0 ? { valid: false, error: errors.join('; ') } : { valid: true };
  },
  generate: generateFilamentSwatchParts,
  metrics: calculateFilamentSwatchMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleFilamentSwatchWorkerMessage);
