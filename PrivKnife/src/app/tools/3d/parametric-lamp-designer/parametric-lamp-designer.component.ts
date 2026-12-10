import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Badge } from '../../../components/badge/badge';
import { Card } from '../../../components/card/card';
import { TranslatePipe } from '../../../core/i18n';
import { BuildPlateOverlay, syncBuildPlateOverlay } from '../shared/build-plate-overlay';
import { BuildPlateProfileService } from '../shared/build-plate-profile.service';
import { BuildPlateToolbarComponent } from '../shared/build-plate-toolbar.component';
import type { BuildPlateFitResult } from '../shared/build-plate-types';
import {
  calculateLampMetrics,
  computeLampMetrics,
  exportBinarySTL,
  export3mf,
  generateLampShadeGeometry,
} from './engine';
import {
  DEFAULT_LAMP_CONFIG,
  FILAMENT_OPTIONS,
  SAMPLE_LAMP_PRESETS,
  SOCKET_DIAMETERS,
} from './test-fixtures';
import {
  CurveType,
  FilamentOption,
  LampConfig,
  LampMetrics,
  LampWorkerRequest,
  LampWorkerResponse,
  MountPosition,
  PresetLampShade,
  PrintMode,
  RibProfile,
  SocketPreset,
} from './types';

@Component({
  selector: 'app-parametric-lamp-designer',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, DecimalPipe, Badge, Card, TranslatePipe, BuildPlateToolbarComponent],
  styleUrl: './parametric-lamp-designer.component.scss',
  template: `
    <div class="c-lamp-designer">
      <!-- Header & Privacy Indicator -->
      <div class="g--text-center g--margin-bottom-6">
        <div class="g--flex-center g--margin-bottom-3">
          <app-badge variant="privacy" [dot]="true">
            {{ 'common.privacyBadge' | translate }}
          </app-badge>
        </div>
        <h1 style="font-size: clamp(1.8rem, 4vw, 2.75rem); font-weight: 800; line-height: 1.2; letter-spacing: -0.02em;">
          {{ 'tools.parametricLampDesigner.name' | translate }}
        </h1>
        <p class="g--margin-top-2 g--margin-x-auto" style="max-width: 820px; color: var(--color-text-secondary); font-size: 1.05rem;">
          {{ 'tools.parametricLampDesigner.description' | translate }}
        </p>
      </div>

      <!-- Presets Ribbon -->
      <div class="g--margin-bottom-5">
        <div class="c-card" style="padding: 12px 16px;">
          <div class="g--flex-center" style="justify-content: space-between; flex-wrap: wrap; gap: 10px;">
            <div class="g--flex-center" style="gap: 8px; flex-wrap: wrap;">
              <span style="font-size: 0.85rem; font-weight: 600; color: var(--color-text-secondary);">
                {{ 'tools.parametricLampDesigner.curatedPresets' | translate }}
              </span>
              @for (preset of presets; track preset.id) {
                <button
                  type="button"
                  class="c-button c-button--small"
                  [class.c-button--primary]="selectedPresetId() === preset.id"
                  [class.c-button--outline]="selectedPresetId() !== preset.id"
                  (click)="loadPreset(preset)">
                  {{ 'tools.parametricLampDesigner.presets.' + preset.id | translate }}
                </button>
              }
            </div>
            <button
              type="button"
              class="c-button c-button--small c-button--ghost"
              (click)="resetToDefaults()">
              {{ 'tools.parametricLampDesigner.resetDefaults' | translate }}
            </button>
          </div>
        </div>
      </div>

      <!-- Main Layout: Controls Left vs 3D Viewport Right -->
      <div class="c-lamp-designer__workspace">
        
        <!-- Controls Column -->
        <div class="c-lamp-designer__controls-column">
          <div class="l-columns l-columns--1" style="gap: 16px;">
            
            <!-- 1. Silhouette & Dimensions -->
            <app-card [title]="'tools.parametricLampDesigner.silhouetteTitle' | translate">
              <div class="l-columns l-columns--1" style="gap: 12px;">
                <div>
                  <label style="font-size: 0.85rem; font-weight: 600; display: block; margin-bottom: 4px;">
                    {{ 'tools.parametricLampDesigner.silhouetteProfile' | translate }}
                  </label>
                  <select
                    class="c-input__control"
                    style="width: 100%;"
                    [ngModel]="config().curveType"
                    (ngModelChange)="updateConfig({ curveType: $event })" aria-label="Lamp profile curve type">
                    <option value="spline">{{ 'tools.parametricLampDesigner.profiles.spline' | translate }}</option>
                    <option value="conical">{{ 'tools.parametricLampDesigner.profiles.conical' | translate }}</option>
                    <option value="hourglass">{{ 'tools.parametricLampDesigner.profiles.hourglass' | translate }}</option>
                    <option value="bulbous">{{ 'tools.parametricLampDesigner.profiles.bulbous' | translate }}</option>
                    <option value="scurve">{{ 'tools.parametricLampDesigner.profiles.scurve' | translate }}</option>
                  </select>
                </div>

                <!-- Height -->
                <div>
                  <div class="g--flex-center" style="justify-content: space-between; font-size: 0.85rem;">
                    <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.totalHeight' | translate }}</span>
                    <span style="font-family: monospace;">{{ config().height }} mm</span>
                  </div>
                  <input
                    type="range"
                    min="80"
                    max="280"
                    step="5"
                    class="c-input__slider"
                    style="width: 100%;"
                    [ngModel]="config().height"
                    (ngModelChange)="updateConfig({ height: +$event })" aria-label="Lamp shade height"/>
                </div>

                <!-- Top & Bottom Radii -->
                <div class="l-columns l-columns--2" style="gap: 12px;">
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.topRadius' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().topRadius }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="25"
                      max="110"
                      step="1"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().topRadius"
                      (ngModelChange)="updateConfig({ topRadius: +$event })" aria-label="Top radius"/>
                  </div>
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.bottomRadius' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().bottomRadius }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="35"
                      max="130"
                      step="1"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().bottomRadius"
                      (ngModelChange)="updateConfig({ bottomRadius: +$event })" aria-label="Bottom radius"/>
                  </div>
                </div>

                <!-- Waist & Mid Radius -->
                <div class="l-columns l-columns--2" style="gap: 12px;">
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.midRadius' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().midRadius }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="25"
                      max="135"
                      step="1"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().midRadius"
                      (ngModelChange)="updateConfig({ midRadius: +$event })" aria-label="Middle radius"/>
                  </div>
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.waistHeightPos' | translate }}</span>
                      <span style="font-family: monospace;">{{ Math.round(config().waistRatio * 100) }}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.15"
                      max="0.85"
                      step="0.05"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().waistRatio"
                      (ngModelChange)="updateConfig({ waistRatio: +$event })" aria-label="Waist vertical position ratio"/>
                  </div>
                </div>

                <!-- Mesh Segments Resolution -->
                <div>
                  <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                    <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.radialResolution' | translate }}</span>
                    <span style="font-family: monospace;">{{ config().radialSegs }} {{ 'tools.parametricLampDesigner.segments' | translate }}</span>
                  </div>
                  <input
                    type="range"
                    min="36"
                    max="180"
                    step="6"
                    class="c-input__slider"
                    style="width: 100%;"
                    [ngModel]="config().radialSegs"
                    (ngModelChange)="updateConfig({ radialSegs: +$event })" aria-label="Radial segments"/>
                </div>
              </div>
            </app-card>

            <!-- 2. Ribs, Fluting & Surface -->
            <app-card [title]="'tools.parametricLampDesigner.ribsTitle' | translate">
              <div class="l-columns l-columns--1" style="gap: 12px;">
                <div>
                  <label style="font-size: 0.85rem; font-weight: 600; display: block; margin-bottom: 4px;">
                    {{ 'tools.parametricLampDesigner.ribWaveShape' | translate }}
                  </label>
                  <select
                    class="c-input__control"
                    style="width: 100%;"
                    [ngModel]="config().ribProfile"
                    (ngModelChange)="updateConfig({ ribProfile: $event })" aria-label="Rib profile shape">
                    <option value="sine">{{ 'tools.parametricLampDesigner.ribProfiles.sine' | translate }}</option>
                    <option value="pleat">{{ 'tools.parametricLampDesigner.ribProfiles.pleat' | translate }}</option>
                    <option value="scallop">{{ 'tools.parametricLampDesigner.ribProfiles.scallop' | translate }}</option>
                    <option value="gear">{{ 'tools.parametricLampDesigner.ribProfiles.gear' | translate }}</option>
                    <option value="voronoi">{{ 'tools.parametricLampDesigner.ribProfiles.voronoi' | translate }}</option>
                  </select>
                </div>

                <!-- Rib Count & Rib Depth -->
                <div class="l-columns l-columns--2" style="gap: 12px;">
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.ribCount' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().ribCount }}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="60"
                      step="2"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().ribCount"
                      (ngModelChange)="updateConfig({ ribCount: +$event })" aria-label="Rib count"/>
                  </div>
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.ribDepth' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().ribDepth }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="18"
                      step="0.5"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().ribDepth"
                      (ngModelChange)="updateConfig({ ribDepth: +$event })" aria-label="Rib depth"/>
                  </div>
                </div>

                <!-- Spiral Twist Angle -->
                <div>
                  <div class="g--flex-center" style="justify-content: space-between; font-size: 0.85rem;">
                    <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.twistAngle' | translate }}</span>
                    <span style="font-family: monospace;">{{ config().twistAngle }}°</span>
                  </div>
                  <input
                    type="range"
                    min="-240"
                    max="240"
                    step="5"
                    class="c-input__slider"
                    style="width: 100%;"
                    [ngModel]="config().twistAngle"
                    (ngModelChange)="updateConfig({ twistAngle: +$event })" aria-label="Twist angle"/>
                </div>

                <!-- Vertical Waves -->
                <div class="l-columns l-columns--2" style="gap: 12px;">
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.verticalWaves' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().vWaveFreq }}</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="8"
                      step="0.5"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().vWaveFreq"
                      (ngModelChange)="updateConfig({ vWaveFreq: +$event })" aria-label="Vertical wave frequency"/>
                  </div>
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.waveAmplitude' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().vWaveAmp }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="10"
                      step="0.5"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().vWaveAmp"
                      (ngModelChange)="updateConfig({ vWaveAmp: +$event })" aria-label="Vertical wave amplitude"/>
                  </div>
                </div>
              </div>
            </app-card>

            <!-- 3. 3D Print & Socket Fitting -->
            <app-card [title]="'tools.parametricLampDesigner.printMountTitle' | translate">
              <div class="l-columns l-columns--1" style="gap: 12px;">
                <!-- Print Mode Toggle -->
                <div>
                  <label style="font-size: 0.85rem; font-weight: 600; display: block; margin-bottom: 4px;">
                    {{ 'tools.parametricLampDesigner.printMode' | translate }}
                  </label>
                  <div class="g--flex-center" style="gap: 8px;">
                    <button
                      type="button"
                      class="c-button c-button--small"
                      style="flex: 1;"
                      [class.c-button--primary]="config().printMode === 'shell'"
                      [class.c-button--outline]="config().printMode !== 'shell'"
                      (click)="updateConfig({ printMode: 'shell' })">
                      {{ 'tools.parametricLampDesigner.printModes.shell' | translate }}
                    </button>
                    <button
                      type="button"
                      class="c-button c-button--small"
                      style="flex: 1;"
                      [class.c-button--primary]="config().printMode === 'vase'"
                      [class.c-button--outline]="config().printMode !== 'vase'"
                      (click)="updateConfig({ printMode: 'vase' })">
                      {{ 'tools.parametricLampDesigner.printModes.vase' | translate }}
                    </button>
                  </div>
                </div>

                @if (config().printMode === 'shell') {
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.85rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.wallThickness' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().wallThickness }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="1.0"
                      max="3.2"
                      step="0.2"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().wallThickness"
                      (ngModelChange)="updateConfig({ wallThickness: +$event })" aria-label="Wall thickness"/>
                  </div>
                }

                <!-- Socket Preset & Mount Position -->
                <div class="l-columns l-columns--2" style="gap: 12px;">
                  <div>
                    <label style="font-size: 0.82rem; font-weight: 600; display: block; margin-bottom: 4px;">
                      {{ 'tools.parametricLampDesigner.socketPreset' | translate }}
                    </label>
                    <select
                      class="c-input__control"
                      style="width: 100%;"
                      [ngModel]="config().socketPreset"
                      (ngModelChange)="onSocketPresetChange($event)" aria-label="Bulb socket preset">
                      <option value="e27">{{ 'tools.parametricLampDesigner.socketPresets.e27' | translate }}</option>
                      <option value="e14">{{ 'tools.parametricLampDesigner.socketPresets.e14' | translate }}</option>
                      <option value="ikea">{{ 'tools.parametricLampDesigner.socketPresets.ikea' | translate }}</option>
                      <option value="custom">{{ 'tools.parametricLampDesigner.socketPresets.custom' | translate }}</option>
                      <option value="none">{{ 'tools.parametricLampDesigner.socketPresets.none' | translate }}</option>
                    </select>
                  </div>
                  <div>
                    <label style="font-size: 0.82rem; font-weight: 600; display: block; margin-bottom: 4px;">
                      {{ 'tools.parametricLampDesigner.mountPos' | translate }}
                    </label>
                    <select
                      class="c-input__control"
                      style="width: 100%;"
                      [ngModel]="config().mountPos"
                      (ngModelChange)="updateConfig({ mountPos: $event })" aria-label="Socket mount position">
                      <option value="bottom">{{ 'tools.parametricLampDesigner.mountPositions.bottom' | translate }}</option>
                      <option value="top">{{ 'tools.parametricLampDesigner.mountPositions.top' | translate }}</option>
                    </select>
                  </div>
                </div>

                @if (config().socketPreset === 'custom') {
                  <div>
                    <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                      <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.customSocketDia' | translate }}</span>
                      <span style="font-family: monospace;">{{ config().socketDia }} mm</span>
                    </div>
                    <input
                      type="range"
                      min="18"
                      max="55"
                      step="1"
                      class="c-input__slider"
                      style="width: 100%;"
                      [ngModel]="config().socketDia"
                      (ngModelChange)="updateConfig({ socketDia: +$event })" aria-label="Socket inner diameter"/>
                  </div>
                }

                @if (config().socketPreset !== 'none' && config().printMode === 'shell') {
                  <div class="l-columns l-columns--2" style="gap: 12px;">
                    <div>
                      <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                        <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.spokeCount' | translate }}</span>
                        <span style="font-family: monospace;">{{ config().spokeCount }}</span>
                      </div>
                      <input
                        type="range"
                        min="2"
                        max="6"
                        step="1"
                        class="c-input__slider"
                        style="width: 100%;"
                        [ngModel]="config().spokeCount"
                        (ngModelChange)="updateConfig({ spokeCount: +$event })" aria-label="Mounting spoke count"/>
                    </div>
                    <div>
                      <div class="g--flex-center" style="justify-content: space-between; font-size: 0.82rem;">
                        <span style="font-weight: 600;">{{ 'tools.parametricLampDesigner.spokeWidth' | translate }}</span>
                        <span style="font-family: monospace;">{{ config().spokeWidth }} mm</span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="10"
                        step="0.5"
                        class="c-input__slider"
                        style="width: 100%;"
                        [ngModel]="config().spokeWidth"
                        (ngModelChange)="updateConfig({ spokeWidth: +$event })" aria-label="Mounting spoke width"/>
                    </div>
                  </div>
                }
              </div>
            </app-card>

            <!-- 4. Material Simulation -->
            <app-card [title]="'tools.parametricLampDesigner.filamentTitle' | translate">
              <div class="g--flex-center" style="gap: 8px; flex-wrap: wrap;">
                @for (fil of filaments; track fil.id) {
                  <button
                    type="button"
                    class="c-button c-button--small"
                    [class.c-button--primary]="selectedFilamentId() === fil.id"
                    [class.c-button--outline]="selectedFilamentId() !== fil.id"
                    (click)="selectFilament(fil.id)">
                    {{ 'tools.parametricLampDesigner.filaments.' + fil.id | translate }}
                  </button>
                }
              </div>
            </app-card>

          </div>
        </div>

        <!-- 3D Viewport & Output Column -->
        <div class="c-lamp-designer__viewport-column">
          <div class="l-columns l-columns--1" style="gap: 16px;">
            
            <!-- 3D Canvas Card -->
            <div class="c-card c-lamp-designer__viewport-card" style="padding: 0;">
              <!-- Viewport Overlay Badges & Controls -->
              <div class="c-lamp-designer__viewport-hud">
                <div class="c-lamp-designer__hud-group">
                  <span class="c-lamp-designer__hud-badge">
                    {{ 'tools.parametricLampDesigner.bedSize' | translate }}
                  </span>
                  <span class="c-lamp-designer__hud-badge">
                    {{ 'tools.parametricLampDesigner.triangles' | translate }} {{ metrics()?.triangleCount | number }}
                  </span>
                </div>

                <div class="c-lamp-designer__hud-group">
                  <button
                    type="button"
                    class="c-lamp-designer__hud-btn"
                    [class.c-lamp-designer__hud-btn--active]="lampLit()"
                    (click)="toggleLampLit()"
                    title="Toggle Bulb Illumination">
                    {{ lampLit() ? ('tools.parametricLampDesigner.bulbOn' | translate) : ('tools.parametricLampDesigner.bulbOff' | translate) }}
                  </button>
                  <button
                    type="button"
                    class="c-lamp-designer__hud-btn"
                    [class.c-lamp-designer__hud-btn--active]="wireframe()"
                    (click)="toggleWireframe()"
                    title="Toggle Wireframe Mesh">
                    {{ 'tools.parametricLampDesigner.mesh' | translate }}
                  </button>
                  <button
                    type="button"
                    class="c-lamp-designer__hud-btn"
                    (click)="resetCamera()"
                    title="Reset Camera View">
                    {{ 'tools.parametricLampDesigner.resetView' | translate }}
                  </button>
                </div>
              </div>

              <!-- WebGL Canvas Container -->
              <div #rendererContainer class="c-lamp-designer__canvas"></div>
              <app-build-plate-toolbar [fit]="buildPlateFit()" />
            </div>

            <!-- Print Telemetry & Specifications -->
            <app-card [title]="'tools.parametricLampDesigner.telemetryTitle' | translate">
              @if (metrics(); as m) {
                <div class="l-columns l-columns--3 g--margin-bottom-4" style="gap: 16px; text-align: center;">
                  <div style="background: var(--color-bg-subtle); padding: 12px; border-radius: 8px;">
                    <div style="font-size: 0.8rem; color: var(--color-text-secondary); font-weight: 600;">
                      {{ 'tools.parametricLampDesigner.dimensions' | translate }}
                    </div>
                    <div style="font-size: 1.15rem; font-weight: 700; margin-top: 4px;">
                      {{ m.dimensionsMm.width }} × {{ m.dimensionsMm.depth }} × {{ m.dimensionsMm.height }} mm
                    </div>
                  </div>
                  <div style="background: var(--color-bg-subtle); padding: 12px; border-radius: 8px;">
                    <div style="font-size: 0.8rem; color: var(--color-text-secondary); font-weight: 600;">
                      {{ 'tools.parametricLampDesigner.estFilament' | translate }}
                    </div>
                    <div style="font-size: 1.15rem; font-weight: 700; margin-top: 4px; color: #10b981;">
                      ~{{ m.estimatedGrams }} {{ 'tools.parametricLampDesigner.grams' | translate }}
                    </div>
                  </div>
                  <div style="background: var(--color-bg-subtle); padding: 12px; border-radius: 8px;">
                    <div style="font-size: 0.8rem; color: var(--color-text-secondary); font-weight: 600;">
                      {{ 'tools.parametricLampDesigner.estPrintTime' | translate }}
                    </div>
                    <div style="font-size: 1.15rem; font-weight: 700; margin-top: 4px;">
                      ~{{ m.estimatedPrintTimeHours }} {{ 'tools.parametricLampDesigner.hours' | translate }}
                    </div>
                  </div>
                </div>

                <div style="border-top: 1px solid var(--color-border-default); padding-top: 12px;">
                  <span style="font-size: 0.85rem; font-weight: 600; display: block; margin-bottom: 6px;">
                    {{ 'tools.parametricLampDesigner.slicerInstructions' | translate }}
                  </span>
                  <ul style="margin: 0; padding-left: 20px; font-size: 0.85rem; color: var(--color-text-secondary);">
                    @for (tip of m.slicerTips; track tip) {
                      <li>{{ (tipI18nMap[tip] || tip) | translate }}</li>
                    }
                  </ul>
                </div>
              }
            </app-card>

            <!-- Export Actions Card -->
            @if (exportError()) {
              <div class="c-alert c-alert--danger g--margin-bottom-3" role="alert">{{ exportError() }}</div>
            }
            <div class="c-card" style="padding: 16px;">
              <div class="l-extremo" style="flex-wrap: wrap; gap: 12px;">
                <div class="l-extremo__area-izquierda g--flex-center" style="gap: 8px;">
                  <button
                    type="button"
                    class="c-button c-button--outline"
                    (click)="captureSnapshot()">
                    {{ 'tools.parametricLampDesigner.exportPng' | translate }}
                  </button>
                </div>
                <div class="l-extremo__area-derecha g--flex-center" style="gap: 10px;">
                  <button
                    type="button"
                    class="c-button c-button--secondary"
                    (click)="download3mf()">
                    {{ 'tools.parametricLampDesigner.export3mf' | translate }}
                  </button>
                  <button
                    type="button"
                    class="c-button c-button--primary"
                    (click)="downloadStl()">
                    {{ 'tools.parametricLampDesigner.exportStl' | translate }}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </div>

      </div>
    </div>
  `,
})
export class ParametricLampDesignerComponent implements AfterViewInit, OnDestroy {
  readonly exportError = signal<string | null>(null);
  @ViewChild('rendererContainer') rendererContainer!: ElementRef<HTMLDivElement>;

  readonly Math = Math;
  readonly presets = SAMPLE_LAMP_PRESETS;
  readonly filaments = FILAMENT_OPTIONS;

  readonly tipI18nMap: Record<string, string> = {
    'Print with 0% infill and 3-4 perimeter walls for translucent diffusion.':
      'tools.parametricLampDesigner.slicerTips.infill',
    'No supports needed: overhangs and collar spokes are self-supporting.':
      'tools.parametricLampDesigner.slicerTips.supports',
    'Recommended layer height 0.16mm - 0.20mm for smooth slope transitions.':
      'tools.parametricLampDesigner.slicerTips.layerHeight',
    'Enable "Spiralize Outer Contour" (Vase Mode) in your slicer.':
      'tools.parametricLampDesigner.slicerTips.vaseMode1',
    'Set line width to 0.6mm - 0.8mm for high optical strength.':
      'tools.parametricLampDesigner.slicerTips.vaseMode2',
    'Recommended 0.20mm - 0.24mm layer height with 0% infill.':
      'tools.parametricLampDesigner.slicerTips.vaseMode3',
  };

  // Reactive state
  readonly config = signal<LampConfig>({ ...DEFAULT_LAMP_CONFIG });
  readonly selectedPresetId = signal<string>('nordic');
  readonly selectedFilamentId = signal<string>('warmwhite');
  readonly lampLit = signal<boolean>(true);
  readonly wireframe = signal<boolean>(false);
  readonly autoRotate = signal<boolean>(false);

  readonly selectedFilament = computed<FilamentOption>(() => {
    const id = this.selectedFilamentId();
    return this.filaments.find((f) => f.id === id) || this.filaments[0];
  });

  // Dedicated single-pass metrics signal (DEFECT-31-02 deduplication)
  readonly metrics = signal<LampMetrics | null>(
    calculateLampMetrics(DEFAULT_LAMP_CONFIG)
  );

  // Three.js instances
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private renderer?: THREE.WebGLRenderer;
  private controls?: OrbitControls;
  private shadeMesh?: THREE.Mesh;
  private bulbLight?: THREE.PointLight;
  private bulbMesh?: THREE.Mesh;
  private gridHelper?: THREE.GridHelper;
  private buildPlateOverlay: BuildPlateOverlay | null = null;
  private animFrameId?: number;
  private worker?: Worker;

  private readonly buildPlateService = inject(BuildPlateProfileService);
  readonly buildPlateFit = signal<BuildPlateFitResult | null>(null);

  private readonly buildPlateSyncEffect = effect(() => {
    this.buildPlateService.profile();
    this.syncBuildPlate();
  });

  ngAfterViewInit(): void {
    this.initThree();
    this.rebuildShadeMesh();
    this.animate();
  }

  ngOnDestroy(): void {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
    this.buildPlateOverlay?.dispose();
    this.buildPlateOverlay = null;
    if (this.worker) {
      this.worker.terminate();
      this.worker = undefined;
    }
    if (this.controls) {
      this.controls.dispose();
    }
    if (this.shadeMesh) {
      this.shadeMesh.geometry.dispose();
      this.disposeMaterial(this.shadeMesh.material);
    }
    if (this.bulbMesh) {
      this.bulbMesh.geometry.dispose();
      this.disposeMaterial(this.bulbMesh.material);
    }
    if (this.gridHelper) {
      this.gridHelper.geometry.dispose();
      this.disposeMaterial(this.gridHelper.material);
    }
    if (this.renderer) {
      this.renderer.dispose();
    }
  }

  loadPreset(preset: PresetLampShade): void {
    this.selectedPresetId.set(preset.id);
    this.config.update((prev) => ({
      ...prev,
      ...preset.config,
    }));
    this.rebuildShadeMesh();
  }

  resetToDefaults(): void {
    this.selectedPresetId.set('nordic');
    this.selectedFilamentId.set('warmwhite');
    this.config.set({ ...DEFAULT_LAMP_CONFIG });
    this.rebuildShadeMesh();
  }

  updateConfig(partial: Partial<LampConfig>): void {
    this.config.update((prev) => ({
      ...prev,
      ...partial,
    }));
    this.rebuildShadeMesh();
  }

  onSocketPresetChange(preset: SocketPreset): void {
    const dia = SOCKET_DIAMETERS[preset] ?? this.config().socketDia;
    this.updateConfig({
      socketPreset: preset,
      socketDia: dia,
    });
  }

  selectFilament(id: string): void {
    this.selectedFilamentId.set(id);
    this.updateMaterial();
  }

  toggleLampLit(): void {
    this.lampLit.update((v) => !v);
    if (this.bulbLight) {
      this.bulbLight.visible = this.lampLit();
    }
    this.updateMaterial();
  }

  toggleWireframe(): void {
    this.wireframe.update((v) => !v);
    if (this.shadeMesh && this.shadeMesh.material instanceof THREE.Material) {
      (this.shadeMesh.material as THREE.MeshStandardMaterial).wireframe = this.wireframe();
    }
  }

  resetCamera(): void {
    if (this.camera && this.controls) {
      this.camera.position.set(0, 180, 360);
      this.controls.target.set(0, this.config().height * 0.5, 0);
      this.controls.update();
    }
  }

  async downloadStl(): Promise<void> {
    this.exportError.set(null);
    const baseName = `PrivKnife_Shade_${this.config().curveType}_${this.config().height}mm_${this.config().socketPreset.toUpperCase()}`;
    let buffer: ArrayBuffer | undefined;

    if (typeof Worker !== 'undefined') {
      try {
        buffer = await this.executeWorkerTask('export-stl');
      } catch (error) {
        this.exportError.set(error instanceof Error ? error.message : 'Lamp export failed. Please try again.');
        return;
      }
    }

    if (!buffer) {
      const geom = generateLampShadeGeometry(this.config());
      buffer = exportBinarySTL(geom, baseName);
      geom.dispose();
    }

    const blob = new Blob([buffer], { type: 'model/stl' });
    const url = URL.createObjectURL(blob);
    this.triggerDownload(url, `${baseName}.stl`);
    URL.revokeObjectURL(url);
  }

  async download3mf(): Promise<void> {
    this.exportError.set(null);
    const baseName = `PrivKnife_Shade_${this.config().curveType}_${this.config().height}mm_${this.config().socketPreset.toUpperCase()}`;
    let blob: Blob | undefined;

    if (typeof Worker !== 'undefined') {
      try {
        const buffer = await this.executeWorkerTask('export-3mf');
        blob = new Blob([buffer], {
          type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml',
        });
      } catch (error) {
        this.exportError.set(error instanceof Error ? error.message : 'Lamp export failed. Please try again.');
        return;
      }
    }

    if (!blob) {
      const geom = generateLampShadeGeometry(this.config());
      blob = await export3mf(geom, this.config());
      geom.dispose();
    }

    const url = URL.createObjectURL(blob);
    this.triggerDownload(url, `${baseName}.3mf`);
    URL.revokeObjectURL(url);
  }

  captureSnapshot(): void {
    if (!this.renderer) return;
    this.renderer.render(this.scene!, this.camera!);
    const dataUrl = this.renderer.domElement.toDataURL('image/png');
    this.triggerDownload(
      dataUrl,
      `PrivKnife_LampShade_${this.config().curveType}_${this.config().height}mm.png`
    );
  }

  private triggerDownload(url: string, filename: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  private executeWorkerTask(type: 'export-stl' | 'export-3mf'): Promise<ArrayBuffer> {
    return new Promise((resolve, reject) => {
      try {
        if (!this.worker) {
          this.worker = new Worker(new URL('./worker', import.meta.url), { type: 'module' });
        }
        const worker = this.worker;
        const id = Date.now();
        const handler = (e: MessageEvent<LampWorkerResponse>) => {
          if (e.data.id === id) {
            if (e.data.type === 'result' && e.data.buffer) {
              worker.removeEventListener('message', handler);
              worker.onerror = null;
              resolve(e.data.buffer);
            } else if (e.data.type === 'error') {
              worker.removeEventListener('message', handler);
              worker.onerror = null;
              reject(new Error(e.data.error || 'Worker task failed'));
            }
          }
        };
        worker.onerror = (event: ErrorEvent) => {
          event.preventDefault();
          worker.removeEventListener('message', handler);
          worker.onerror = null;
          worker.terminate();
          if (this.worker === worker) this.worker = undefined;
          reject(new Error(event.message || 'Lamp generation worker failed'));
        };
        worker.addEventListener('message', handler);
        worker.postMessage({ id, type, config: this.config() } as LampWorkerRequest);
      } catch (err) {
        reject(err);
      }
    });
  }

  private initThree(): void {
    const container = this.rendererContainer.nativeElement;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, width / height, 1, 2000);
    this.camera.position.set(0, 180, 360);

    // Ambient light
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    this.scene.add(ambientLight);

    // Key direct light
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.65);
    dirLight.position.set(200, 400, 250);
    this.scene.add(dirLight);

    // Fill light
    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.35);
    fillLight.position.set(-200, 150, -200);
    this.scene.add(fillLight);

    // Internal Warm LED bulb point light
    this.bulbLight = new THREE.PointLight(0xffaa44, 2.5, 450, 1.2);
    this.bulbLight.position.set(0, this.config().height * 0.5, 0);
    this.scene.add(this.bulbLight);

    // Bulb visual sphere
    const bulbGeom = new THREE.SphereGeometry(14, 24, 16);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffea88 });
    this.bulbMesh = new THREE.Mesh(bulbGeom, bulbMat);
    this.bulbMesh.position.copy(this.bulbLight.position);
    this.scene.add(this.bulbMesh);

    // 3D Printer Bed Grid (256x256mm)
    this.gridHelper = new THREE.GridHelper(256, 16, 0x38bdf8, 0x334155);
    this.gridHelper.position.y = 0;
    this.scene.add(this.gridHelper);
    this.buildPlateOverlay = new BuildPlateOverlay(this.scene, { upAxis: 'y' });

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      this.renderer.setSize(width, height);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.shadowMap.enabled = true;
      container.appendChild(this.renderer.domElement);

      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.05;
      this.controls.target.set(0, this.config().height * 0.5, 0);
      this.controls.update();
    } catch {
      // In headless test environments where WebGL is mocked or unavailable
    }
  }

  private rebuildShadeMesh(): void {
    if (!this.scene) return;

    if (this.shadeMesh) {
      this.scene.remove(this.shadeMesh);
      this.shadeMesh.geometry.dispose();
      this.disposeMaterial(this.shadeMesh.material);
      this.shadeMesh = undefined;
    }

    try {
      const geom = generateLampShadeGeometry(this.config());
      this.metrics.set(calculateLampMetrics(this.config(), geom));
      const mat = this.createShadeMaterial();

      this.shadeMesh = new THREE.Mesh(geom, mat);
      this.shadeMesh.castShadow = true;
      this.shadeMesh.receiveShadow = true;
      this.scene.add(this.shadeMesh);

      if (this.bulbLight && this.bulbMesh) {
        const bulbY = this.config().height * (this.config().mountPos === 'top' ? 0.65 : 0.45);
        this.bulbLight.position.y = bulbY;
        this.bulbMesh.position.y = bulbY;
      }

      if (this.controls) {
        this.controls.target.set(0, this.config().height * 0.5, 0);
      }
      this.syncBuildPlate();
    } catch {
      // Handles headless test mode
    }
  }

  private syncBuildPlate(): void {
    const fit = syncBuildPlateOverlay(
      this.buildPlateOverlay,
      this.buildPlateService.profile(),
      this.shadeMesh ?? null,
      this.gridHelper ?? null
    );
    if (fit) {
      this.buildPlateFit.set(fit);
    }
  }

  private createShadeMaterial(): THREE.MeshStandardMaterial {
    const fil = this.selectedFilament();
    const isLit = this.lampLit();

    return new THREE.MeshStandardMaterial({
      color: fil.baseColor,
      roughness: fil.roughness,
      metalness: 0.05,
      side: THREE.DoubleSide,
      wireframe: this.wireframe(),
      emissive: isLit ? fil.glowColor : 0x000000,
      emissiveIntensity: isLit ? 0.45 * fil.transmissionStrength : 0.0,
      vertexColors: false,
    });
  }

  private updateMaterial(): void {
    if (this.shadeMesh) {
      this.disposeMaterial(this.shadeMesh.material);
      const newMat = this.createShadeMaterial();
      this.shadeMesh.material = newMat;
    }
  }

  private disposeMaterial(mat: THREE.Material | THREE.Material[] | undefined): void {
    if (!mat) return;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else {
      mat.dispose();
    }
  }

  private animate = (): void => {
    if (this.renderer && this.scene && this.camera) {
      if (this.controls) {
        this.controls.update();
      }
      if (this.autoRotate() && this.shadeMesh) {
        this.shadeMesh.rotation.y += 0.005;
      }
      this.renderer.render(this.scene, this.camera);
    }
    if (typeof requestAnimationFrame !== 'undefined') {
      this.animFrameId = requestAnimationFrame(this.animate);
    }
  };
}
