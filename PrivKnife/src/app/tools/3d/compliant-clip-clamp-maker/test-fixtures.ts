import { CompliantClipClampOptions, DEFAULT_COMPLIANT_CLIP_OPTIONS } from './types';

export const BAG_CLIP_COFFEE_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  mode: 'bag_clip',
  material: 'petg',
  jawLengthMm: 110,
  clipWidthMm: 16,
  bagSpineLabel: 'COFFEE',
  copyCount: 1,
};

export const BROOM_CLAMP_4PACK_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  mode: 'pipe_snap_clamp',
  material: 'petg',
  pipeDiameterMm: 24,
  wrapAngleDeg: 235,
  clampHeightMm: 18,
  armThicknessMm: 3.2,
  mountStyle: 'screw_ears',
  copyCount: 4,
};

export const ZIP_TIE_9PACK_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  mode: 'zip_tie_anchor',
  tieWidthMm: 4.8,
  tieThicknessMm: 1.5,
  fourWayEntry: true,
  mountStyle: 'screw_center',
  copyCount: 9,
};

export const HIGH_STRAIN_PLA_CLAMP_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  mode: 'pipe_snap_clamp',
  material: 'pla',
  pipeDiameterMm: 18,
  wrapAngleDeg: 255,
  armThicknessMm: 5.5,
  copyCount: 1,
};

export const INVALID_PIPE_DIAMETER_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  mode: 'pipe_snap_clamp',
  pipeDiameterMm: 2,
};

export const INVALID_COPY_COUNT_FIXTURE: CompliantClipClampOptions = {
  ...DEFAULT_COMPLIANT_CLIP_OPTIONS,
  copyCount: 50,
};
