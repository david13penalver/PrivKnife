import { listenForWorkshopRequests, makeWorkshopHandler } from '../shared/workshop-worker';
import {
  calculatePlantStakeMetrics,
  exportTo3mf,
  exportToBinaryStl,
  generatePlantStakeParts,
  validatePlantStakeOptions,
} from './engine';
import { PlantStakeLabelOptions } from './types';

export const handlePlantStakeWorkerMessage = makeWorkshopHandler<PlantStakeLabelOptions>({
  validate: validatePlantStakeOptions,
  generate: generatePlantStakeParts,
  metrics: calculatePlantStakeMetrics,
  stl: exportToBinaryStl,
  threeMf: exportTo3mf,
});

listenForWorkshopRequests(handlePlantStakeWorkerMessage);
