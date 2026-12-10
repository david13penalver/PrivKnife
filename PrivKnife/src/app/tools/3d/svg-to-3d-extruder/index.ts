import { ToolDefinition } from '../../../core/models/tool.model';

export const svgTo3dExtruderTool: ToolDefinition = {
  id: 'svg-to-3d-extruder',
  i18nKey: 'svgTo3dExtruder',
  name: 'SVG & Logo to 3D Embossed Sign, Keychain & Multi-Color Badge Maker',
  category: '3d',
  description:
    'Convert any .SVG logo or vector graphic into multi-color .3MF keychains, magnet badges, flush-inlay coasters, and freestanding 3D signs locally in your browser.',
  keywords: [
    'svg to 3d',
    'svg to 3mf',
    'multicolor keychain 3d print',
    'flush inlay coaster',
    'logo to stl',
    'bambu ams svg',
  ],
  icon: '🎨',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./svg-to-3d-extruder.component').then((m) => m.SvgTo3dExtruderComponent),
};
