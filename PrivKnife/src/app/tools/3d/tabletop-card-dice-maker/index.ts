import { ToolDefinition } from '../../../core/models/tool.model';

export const tabletopCardDiceMakerTool: ToolDefinition = {
  id: 'tabletop-card-dice-maker',
  i18nKey: 'tabletopCardDiceMaker',
  name: 'Parametric Tabletop Card Deck Box, Sleeved Card Tray & Dice Tower Maker',
  category: '3d',
  description:
    'Design exact-fit sleeved card deck boxes (MTG, Euro, Tarot, custom), slanted draw/discard shoes, curved-scoop token trays, and support-free dice towers as .STL and .3MF.',
  keywords: [
    'parametric sleeved card deck box',
    'board game token tray stl',
    '45 deg dice tower 3d print',
    'mtg commander deck box 3mf',
    'draw discard card shoe',
  ],
  icon: '🎲',
  isFullyClientSide: true,
  loadComponent: () =>
    import('./tabletop-card-dice-maker.component').then((m) => m.TabletopCardDiceMakerComponent),
};
