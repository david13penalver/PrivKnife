import { ToolDefinition } from '../../../core/models/tool.model';

export const multiboardMakerTool: ToolDefinition = {
  id: 'multiboard-maker',
  i18nKey: 'multiboardMaker',
  name: 'Multiboard Tile, Snap & Custom Accessory Generator',
  category: '3d',
  description:
    'Generate 25mm-pitch Multiboard wall tiles, calibrated snap inserts (captive nuts, magnets, connectors), custom tool hooks, and hanging bins as .STL and .3MF.',
  keywords: [
    'multiboard tile generator',
    'multiboard snap stl',
    '25mm wall grid 3d print',
    'multiboard hook bin',
    'modular pegboard 3mf',
  ],
  icon: '🧩',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./multiboard-maker.component').then((m) => m.MultiboardMakerComponent),
};
