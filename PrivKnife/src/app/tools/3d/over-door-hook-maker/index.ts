import { ToolDefinition } from '../../../core/models/tool.model';

export const overDoorHookMakerTool: ToolDefinition = {
  id: 'over-door-hook-maker',
  i18nKey: 'overDoorHookMaker',
  name: 'Parametric Over-the-Door Towel, Coat & Cabinet Hook Hanger Maker',
  category: '3d',
  description:
    'Print support-free side-extruded over-the-door towel & coat hooks, double-sided shower glass hangers, flat-pack multi-hook racks, and kitchen cabinet towel bars as .STL and .3MF.',
  keywords: [
    'over the door towel hook stl',
    'custom door hanger 3d print',
    'shower glass hook 3mf',
    'cabinet dish towel bar stl',
    'multi hook door rack 3d print',
  ],
  icon: '🪝',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./over-door-hook-maker.component').then((m) => m.OverDoorHookMakerComponent),
};
