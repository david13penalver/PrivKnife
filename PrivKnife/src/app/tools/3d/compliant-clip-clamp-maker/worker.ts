import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculateCompliantClipMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generateCompliantClipParts,
  validateCompliantOptions,
} from './engine';
import { CompliantClipClampOptions } from './types';

export const handleCompliantClipWorkerMessage = makeWorkshopHandler<CompliantClipClampOptions>({
  validate: validateCompliantOptions,
  generate: generateCompliantClipParts,
  metrics: calculateCompliantClipMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handleCompliantClipWorkerMessage);
