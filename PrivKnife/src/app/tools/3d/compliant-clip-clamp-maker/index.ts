import { ToolDefinition } from '../../../core/models/tool.model';

export const compliantClipClampMakerTool: ToolDefinition = {
  id: 'compliant-clip-clamp-maker',
  i18nKey: 'compliantClipClampMaker',
  name: 'Parametric Compliant Bag Clip, Broom-Pipe Snap Clamp & Cable-Tie Anchor Maker',
  category: '3d',
  description:
    'Print material-tuned living-hinge bag clips, exact-diameter broom/pipe snap clamps, and batch zip-tie mounting anchors flat on the bed as .STL and .3MF.',
  keywords: [
    'bag clip 3d print',
    'broom handle clamp stl',
    'pipe snap clamp',
    'zip tie anchor 3mf',
    'living hinge 3d print',
  ],
  icon: '📎',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./compliant-clip-clamp-maker.component').then(
      (m) => m.CompliantClipClampMakerComponent
    ),
};
