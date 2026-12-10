import { ToolDefinition } from '../../../core/models/tool.model';

export const stlBedSplitterTool: ToolDefinition = {
  id: 'stl-bed-splitter',
  i18nKey: 'stlBedSplitter',
  name: 'Large Model Bed Splitter & Alignment Dowel Cutter',
  category: '3d',
  description:
    'Split oversized .STL, .3MF, and .OBJ models into printer-sized pieces with tolerance-calibrated alignment dowels or dovetail joints locally in your browser.',
  keywords: [
    'stl splitter',
    'split large stl',
    '3mf bed splitter',
    'alignment dowel pins',
    'dovetail cut 3d print',
    'bambu a1 mini split',
  ],
  icon: '✂️',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./stl-bed-splitter.component').then((m) => m.StlBedSplitterComponent),
};
