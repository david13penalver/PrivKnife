import { ToolDefinition } from '../../../core/models/tool.model';

export const hosePipeAdapterMakerTool: ToolDefinition = {
  id: 'hose-pipe-adapter-maker',
  i18nKey: 'hosePipeAdapterMaker',
  name: 'Parametric Vacuum Hose, Dust-Collector & Pipe Reducer / Adapter Maker',
  category: '3d',
  description:
    'Generate caliper-exact, support-free vacuum hose reducers, stepped shop-vac adapters, enclosure exhaust flanges, and barbed tubing couplers as .STL and .3MF.',
  keywords: [
    'vacuum hose adapter stl',
    'shop vac reducer 3d print',
    'dust collector flange',
    'pipe coupler 3mf',
    'hose barb generator',
  ],
  icon: '🔌',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./hose-pipe-adapter-maker.component').then((m) => m.HosePipeAdapterMakerComponent),
};
