import { ToolDefinition } from '../../../core/models/tool.model';

export const displayStandMiniBaseMakerTool: ToolDefinition = {
  id: 'display-stand-mini-base-maker',
  i18nKey: 'displayStandMiniBaseMaker',
  name: 'Parametric Miniature Base, Display Riser & Collector Stand Maker',
  category: '3d',
  description:
    'Generate magnetized tabletop miniature bases (batch plates up to 20), collector slab/phone easels, filament-saving tiered display risers, and handheld/controller stands as .STL and .3MF.',
  keywords: [
    'parametric miniature base generator',
    'magnet pocket wargaming base stl',
    'display riser shelf 3d print',
    'collector card slab easel',
    'controller stand 3mf',
  ],
  icon: '🏆',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./display-stand-mini-base-maker.component').then(
      (m) => m.DisplayStandMiniBaseMakerComponent
    ),
};
