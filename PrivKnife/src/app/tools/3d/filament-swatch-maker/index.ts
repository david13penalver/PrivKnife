import { ToolDefinition } from '../../../core/models/tool.model';

export const filamentSwatchMakerTool: ToolDefinition = {
  id: 'filament-swatch-maker',
  i18nKey: 'filamentSwatchMaker',
  name: 'Parametric Filament Swatch Card, Transparency Wedge & Spool Clip Maker',
  category: '3d',
  description:
    'Generate custom-labeled filament swatch cards (Bambu/Prusa/custom sizes), exact-layer translucency step wedges, swatch display racks, and batch spool clips as .STL and .3MF.',
  keywords: [
    'parametric 3d filament swatch card generator',
    'hueforge transmission distance wedge stl',
    'spool clip 1.75mm 3d print',
    'filament swatch rack organizer 3mf',
    'bambu lab swatch maker',
  ],
  icon: '🎨',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./filament-swatch-maker.component').then((m) => m.FilamentSwatchMakerComponent),
};
