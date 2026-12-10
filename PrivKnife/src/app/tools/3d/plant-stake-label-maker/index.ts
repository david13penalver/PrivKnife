import { ToolDefinition } from '../../../core/models/tool.model';

export const plantStakeLabelMakerTool: ToolDefinition = {
  id: 'plant-stake-label-maker',
  i18nKey: 'plantStakeLabelMaker',
  name: 'Parametric Garden Plant Stake, Herb Label & Cable Tag Maker',
  category: '3d',
  description:
    'Turn a comma-separated list of herbs, plants, or cables into a flat, dual-color .3MF / .STL batch plate of soil stakes, pot-rim clips, or zip-tie wire ID tags.',
  keywords: [
    '3d printed garden plant label stake',
    'herb marker stl 3mf',
    'zip tie cable tag generator',
    'pot rim clip label 3d print',
    'batch multi label 3d print',
  ],
  icon: '🌱',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./plant-stake-label-maker.component').then((m) => m.PlantStakeLabelMakerComponent),
};
