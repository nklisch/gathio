# Design Document: Event Theme System

**Version:** 1.0  
**Status:** Proposed  
**Author:** Design Team  
**Date:** November 10, 2025  
**Related Issues:** N/A  
**Target Release:** 1.9.0

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Background & Motivation](#background--motivation)
3. [Goals & Non-Goals](#goals--non-goals)
4. [Design Overview](#design-overview)
5. [Data Model Changes](#data-model-changes)
6. [Theme Configuration](#theme-configuration)
7. [UI Components](#ui-components)
8. [Implementation Plan](#implementation-plan)
9. [Security Considerations](#security-considerations)
10. [Success Metrics](#success-metrics)

---

## Executive Summary

This design document outlines a **flexible theme system** for Gathio events that allows event organizers to customize the visual appearance of their event pages. The system will support:

- **Custom background colors and gradients**
- **Custom accent/theme colors** for buttons and highlights
- **Background patterns** from a curated library
- **Custom background images** (uploaded or URL)
- **Text color presets** (light/dark) for readability
- **Preview mode** during event creation/editing

This enhancement will make events more visually distinctive and allow organizers to match their event's aesthetic to their brand or theme while maintaining Gathio's clean, accessible design principles.

---

## Background & Motivation

### Current State

Currently, all Gathio events share the same visual design:
- Purple accent color (`--color-purple: hsl(273, 44%, 58%)`)
- White background with subtle patterns
- Fixed header image layout with gradient overlay
- Consistent typography and spacing

While this creates visual consistency, it limits event personalization and brand alignment.

### User Stories

**As an event organizer**, I want to:
- Match my event page colors to my organization's brand
- Use festive colors for holiday events (red/green for Christmas, orange for Halloween)
- Create visually distinct pages for different event series
- Make my event stand out in a crowded calendar

**As an attendee**, I want:
- Visually appealing, distinctive event pages
- Good readability regardless of color choices
- Consistent branding across event series from the same organizer

---

## Goals & Non-Goals

### Goals

1. ✅ Allow custom color schemes per event
2. ✅ Support background patterns and custom images
3. ✅ Ensure accessibility (WCAG AA contrast ratios)
4. ✅ Preview themes before publishing
5. ✅ Provide sensible defaults and presets
6. ✅ Maintain mobile responsiveness
7. ✅ Keep existing jimp image processing pipeline

### Non-Goals

1. ❌ Full CSS customization (too complex, security risk)
2. ❌ Custom fonts (bandwidth/performance concerns)
3. ❌ Animations or transitions (keep it simple)
4. ❌ Theme marketplace or sharing between users
5. ❌ Dark mode support (future feature)
6. ❌ Per-section theming (single theme per event)

---

## Design Overview

### Theme Architecture

```
Event Theme = {
  Background: Color/Gradient/Pattern/Image
  + Accent Color: Primary interactive elements
  + Text Mode: Light/Dark (auto-calculated or manual)
}
```

### Theme Storage

Themes are stored as JSON in the Event model:

```typescript
interface EventTheme {
    // Background options (only one active)
    backgroundColor?: string;           // Solid color: "#ffffff"
    backgroundGradient?: {              // Gradient
        type: 'linear' | 'radial';
        angle?: number;                 // For linear (0-360)
        colors: string[];               // ["#ff0000", "#00ff00"]
        stops?: number[];               // [0, 100] - optional
    };
    backgroundPattern?: string;         // Pattern ID: "seigaiha", "dots", etc.
    backgroundImage?: string;           // Custom image filename or URL
    backgroundImageOpacity?: number;    // 0-100, default 100
    
    // Accent color
    accentColor?: string;               // "#8b5cf6" (purple default)
    
    // Text contrast
    textMode?: 'light' | 'dark' | 'auto';  // Default: 'auto'
    
    // Header overlay
    headerOverlay?: boolean;            // Gradient overlay on header, default true
    headerOverlayOpacity?: number;      // 0-100, default 85
}
```

---

## Data Model Changes

### Event Model Update

**File:** `src/models/Event.ts`

Add new field to Event schema:

```typescript
export interface IEvent extends mongoose.Document {
    // ... existing fields ...
    image?: string;
    url?: string;
    
    // NEW: Theme configuration
    theme?: {
        backgroundColor?: string;
        backgroundGradient?: {
            type: string;
            angle?: number;
            colors: string[];
            stops?: number[];
        };
        backgroundPattern?: string;
        backgroundImage?: string;
        backgroundImageOpacity?: number;
        accentColor?: string;
        textMode?: string;
        headerOverlay?: boolean;
        headerOverlayOpacity?: number;
    };
    
    creatorEmail?: string;
    // ... rest of fields ...
}
```

Schema definition:

```typescript
const EventSchema = new mongoose.Schema({
    // ... existing fields ...
    
    theme: {
        type: {
            backgroundColor: String,
            backgroundGradient: {
                type: {
                    type: String,
                    enum: ['linear', 'radial']
                },
                angle: Number,
                colors: [String],
                stops: [Number]
            },
            backgroundPattern: String,
            backgroundImage: String,
            backgroundImageOpacity: {
                type: Number,
                min: 0,
                max: 100,
                default: 100
            },
            accentColor: String,
            textMode: {
                type: String,
                enum: ['light', 'dark', 'auto'],
                default: 'auto'
            },
            headerOverlay: {
                type: Boolean,
                default: true
            },
            headerOverlayOpacity: {
                type: Number,
                min: 0,
                max: 100,
                default: 85
            }
        },
        required: false
    },
    
    // ... rest of schema ...
});
```

### Migration Strategy

- New field is optional - existing events work without themes
- Default theme values match current design
- No database migration required

---

## Theme Configuration

### Theme Presets

Provide 8-10 curated presets for quick selection:

```typescript
// src/lib/theme-presets.ts

export const THEME_PRESETS = {
    default: {
        accentColor: '#8b5cf6',
        backgroundColor: '#ffffff',
        textMode: 'dark'
    },
    ocean: {
        backgroundGradient: {
            type: 'linear',
            angle: 135,
            colors: ['#667eea', '#764ba2']
        },
        accentColor: '#4facfe',
        textMode: 'light'
    },
    sunset: {
        backgroundGradient: {
            type: 'linear',
            angle: 180,
            colors: ['#ff6b6b', '#feca57', '#ee5a6f']
        },
        accentColor: '#ff6348',
        textMode: 'light'
    },
    forest: {
        backgroundGradient: {
            type: 'linear',
            angle: 45,
            colors: ['#134e5e', '#71b280']
        },
        accentColor: '#52c41a',
        textMode: 'light'
    },
    minimal: {
        backgroundColor: '#f5f5f5',
        accentColor: '#000000',
        textMode: 'dark'
    },
    vibrant: {
        backgroundGradient: {
            type: 'radial',
            colors: ['#f093fb', '#f5576c']
        },
        accentColor: '#eb2f96',
        textMode: 'light'
    },
    professional: {
        backgroundColor: '#1e3a8a',
        accentColor: '#3b82f6',
        textMode: 'light'
    },
    warm: {
        backgroundGradient: {
            type: 'linear',
            angle: 90,
            colors: ['#fa709a', '#fee140']
        },
        accentColor: '#f59e0b',
        textMode: 'dark'
    }
};
```

### Background Patterns

Curated pattern library (SVG patterns):

```typescript
export const BACKGROUND_PATTERNS = {
    seigaiha: '/images/seigaiha.png',        // Current default
    dots: '/images/patterns/dots.svg',
    diagonal: '/images/patterns/diagonal.svg',
    grid: '/images/patterns/grid.svg',
    waves: '/images/patterns/waves.svg',
    hexagons: '/images/patterns/hexagons.svg'
};
```

### Accessibility Helper

Automatic contrast calculation:

```typescript
// src/util/theme-helpers.ts

export function calculateLuminance(hex: string): number {
    const rgb = hexToRgb(hex);
    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map(val => {
        val = val / 255;
        return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hex1: string, hex2: string): number {
    const lum1 = calculateLuminance(hex1);
    const lum2 = calculateLuminance(hex2);
    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);
    return (lighter + 0.05) / (darker + 0.05);
}

export function determineTextMode(backgroundColor: string): 'light' | 'dark' {
    const luminance = calculateLuminance(backgroundColor);
    return luminance > 0.5 ? 'dark' : 'light';
}

export function validateTheme(theme: EventTheme): { valid: boolean; warnings: string[] } {
    const warnings: string[] = [];
    
    if (theme.accentColor && theme.backgroundColor) {
        const contrast = getContrastRatio(theme.accentColor, theme.backgroundColor);
        if (contrast < 4.5) {
            warnings.push('Accent color may not have sufficient contrast with background (WCAG AA requires 4.5:1)');
        }
    }
    
    return {
        valid: warnings.length === 0,
        warnings
    };
}
```

---

## UI Components

### Theme Editor (Event Creation/Edit Form)

Add theme customization section to event form:

**File:** `views/partials/themeEditor.handlebars`

```handlebars
<div class="form-group">
    <label>{{t "views.partials.themeeditor.title"}}</label>
    <small class="form-text text-muted">{{t "views.partials.themeeditor.description"}}</small>
    
    <!-- Theme Presets -->
    <div class="theme-presets mt-3">
        <label class="d-block mb-2">{{t "views.partials.themeeditor.presets"}}</label>
        <div class="preset-grid">
            {{#each themePresets}}
            <button type="button" class="preset-button" data-preset="{{@key}}" 
                    style="background: {{this.preview}}">
                <span>{{t (concat "themes." @key)}}</span>
            </button>
            {{/each}}
        </div>
    </div>
    
    <!-- Custom Theme Options -->
    <div class="custom-theme-options mt-4" x-data="themeEditor()">
        <div class="form-check mb-3">
            <input class="form-check-input" type="checkbox" id="customThemeCheckbox" 
                   x-model="customThemeEnabled">
            <label class="form-check-label" for="customThemeCheckbox">
                {{t "views.partials.themeeditor.customize"}}
            </label>
        </div>
        
        <div x-show="customThemeEnabled" class="theme-controls">
            <!-- Background Type -->
            <div class="form-group">
                <label>{{t "views.partials.themeeditor.background"}}</label>
                <select class="form-control" x-model="backgroundType">
                    <option value="color">{{t "themes.background.solidcolor"}}</option>
                    <option value="gradient">{{t "themes.background.gradient"}}</option>
                    <option value="pattern">{{t "themes.background.pattern"}}</option>
                    <option value="image">{{t "themes.background.image"}}</option>
                </select>
            </div>
            
            <!-- Color Picker (if color/gradient selected) -->
            <div x-show="backgroundType === 'color'" class="form-group">
                <label>{{t "themes.background.color"}}</label>
                <input type="color" class="form-control" x-model="backgroundColor">
            </div>
            
            <!-- Gradient Controls -->
            <div x-show="backgroundType === 'gradient'" class="gradient-controls">
                <div class="form-group">
                    <label>{{t "themes.gradient.color1"}}</label>
                    <input type="color" class="form-control" x-model="gradientColor1">
                </div>
                <div class="form-group">
                    <label>{{t "themes.gradient.color2"}}</label>
                    <input type="color" class="form-control" x-model="gradientColor2">
                </div>
                <div class="form-group">
                    <label>{{t "themes.gradient.angle"}}</label>
                    <input type="range" class="form-control-range" min="0" max="360" 
                           x-model="gradientAngle">
                    <small class="form-text" x-text="gradientAngle + '°'"></small>
                </div>
            </div>
            
            <!-- Pattern Selector -->
            <div x-show="backgroundType === 'pattern'" class="pattern-selector">
                <div class="pattern-grid">
                    {{#each backgroundPatterns}}
                    <button type="button" class="pattern-option" 
                            data-pattern="{{@key}}"
                            style="background-image: url({{this}})">
                    </button>
                    {{/each}}
                </div>
            </div>
            
            <!-- Accent Color -->
            <div class="form-group mt-3">
                <label>{{t "themes.accentcolor"}}</label>
                <input type="color" class="form-control" x-model="accentColor">
                <small class="form-text">{{t "themes.accentcolor.description"}}</small>
            </div>
            
            <!-- Text Mode -->
            <div class="form-group">
                <label>{{t "themes.textmode"}}</label>
                <select class="form-control" x-model="textMode">
                    <option value="auto">{{t "themes.textmode.auto"}}</option>
                    <option value="light">{{t "themes.textmode.light"}}</option>
                    <option value="dark">{{t "themes.textmode.dark"}}</option>
                </select>
            </div>
        </div>
    </div>
    
    <!-- Live Preview -->
    <div class="theme-preview mt-4">
        <label class="d-block mb-2">{{t "views.partials.themeeditor.preview"}}</label>
        <div id="theme-preview-container" class="preview-box">
            <div class="preview-content" :style="previewStyles()">
                <h4>{{t "views.partials.themeeditor.preview.title"}}</h4>
                <p>{{t "views.partials.themeeditor.preview.text"}}</p>
                <button class="button button--primary">{{t "common.rsvp"}}</button>
            </div>
        </div>
    </div>
    
    <!-- Hidden Inputs for Form Submission -->
    <input type="hidden" name="theme" x-model="JSON.stringify(getThemeData())">
</div>
```

### CSS Variables Injection

Apply theme dynamically on event page:

**File:** `views/event.handlebars`

```handlebars
{{#if eventData.theme}}
<style>
:root {
    {{#if eventData.theme.accentColor}}
    --color-purple: {{eventData.theme.accentColor}};
    --color-purple-dark: {{darken eventData.theme.accentColor 20}};
    --color-purple-light: {{lighten eventData.theme.accentColor 40}};
    {{/if}}
    
    {{#if (eq eventData.theme.textMode "light")}}
    --text-color: #ffffff;
    --text-color-muted: rgba(255, 255, 255, 0.7);
    {{else if (eq eventData.theme.textMode "dark")}}
    --text-color: #1a1a1a;
    --text-color-muted: rgba(0, 0, 0, 0.6);
    {{/if}}
}

main.event {
    {{#if eventData.theme.backgroundColor}}
    background-color: {{eventData.theme.backgroundColor}};
    {{/if}}
    
    {{#if eventData.theme.backgroundGradient}}
    background: {{generateGradientCSS eventData.theme.backgroundGradient}};
    {{/if}}
    
    {{#if eventData.theme.backgroundPattern}}
    background-image: url('{{getPatternURL eventData.theme.backgroundPattern}}');
    background-repeat: repeat;
    {{/if}}
    
    {{#if eventData.theme.backgroundImage}}
    background-image: url('/events/{{eventData.theme.backgroundImage}}');
    background-size: cover;
    background-position: center;
    background-attachment: fixed;
    {{#if eventData.theme.backgroundImageOpacity}}
    opacity: {{divide eventData.theme.backgroundImageOpacity 100}};
    {{/if}}
    {{/if}}
}

{{#if eventData.theme.textMode}}
main.event, main.event h1, main.event h2, main.event h3, main.event p {
    color: var(--text-color);
}

main.event .text-muted {
    color: var(--text-color-muted) !important;
}
{{/if}}
</style>
{{/if}}
```

### Handlebars Helpers

**File:** `src/helpers.ts`

```typescript
export function getThemeHelpers() {
    return {
        darken: (color: string, percent: number) => {
            // Darken hex color by percent
            const rgb = hexToRgb(color);
            const factor = 1 - (percent / 100);
            const r = Math.round(rgb.r * factor);
            const g = Math.round(rgb.g * factor);
            const b = Math.round(rgb.b * factor);
            return rgbToHex(r, g, b);
        },
        
        lighten: (color: string, percent: number) => {
            // Lighten hex color by percent
            const rgb = hexToRgb(color);
            const factor = percent / 100;
            const r = Math.round(rgb.r + (255 - rgb.r) * factor);
            const g = Math.round(rgb.g + (255 - rgb.g) * factor);
            const b = Math.round(rgb.b + (255 - rgb.b) * factor);
            return rgbToHex(r, g, b);
        },
        
        generateGradientCSS: (gradient: any) => {
            if (gradient.type === 'linear') {
                const angle = gradient.angle || 180;
                const colors = gradient.colors.join(', ');
                return `linear-gradient(${angle}deg, ${colors})`;
            } else if (gradient.type === 'radial') {
                const colors = gradient.colors.join(', ');
                return `radial-gradient(circle, ${colors})`;
            }
            return '';
        },
        
        getPatternURL: (pattern: string) => {
            const patterns: Record<string, string> = {
                seigaiha: '/images/seigaiha.png',
                dots: '/images/patterns/dots.svg',
                diagonal: '/images/patterns/diagonal.svg',
                grid: '/images/patterns/grid.svg',
                waves: '/images/patterns/waves.svg',
                hexagons: '/images/patterns/hexagons.svg'
            };
            return patterns[pattern] || '/images/seigaiha.png';
        }
    };
}
```

---

## Implementation Plan

### Phase 1: Data Model & Backend (Week 1)

- [ ] Add `theme` field to Event model
- [ ] Update event creation route to accept theme data
- [ ] Update event edit route to accept theme data
- [ ] Create theme validation utilities
- [ ] Add theme preset definitions

### Phase 2: Theme Helpers & Processing (Week 1-2)

- [ ] Implement color manipulation helpers (darken/lighten)
- [ ] Create gradient CSS generator
- [ ] Build contrast calculator
- [ ] Add theme validation middleware
- [ ] Create SVG patterns for pattern library

### Phase 3: UI Components (Week 2-3)

- [ ] Build theme editor component
- [ ] Add preset selector
- [ ] Implement live preview
- [ ] Create color picker integration
- [ ] Add pattern selector grid

### Phase 4: Event Page Rendering (Week 3)

- [ ] Apply theme CSS variables to event pages
- [ ] Handle text color modes
- [ ] Test background options (color/gradient/pattern/image)
- [ ] Ensure mobile responsiveness
- [ ] Add fallbacks for unsupported themes

### Phase 5: Testing & Refinement (Week 4)

- [ ] Accessibility testing (contrast ratios)
- [ ] Cross-browser testing
- [ ] Mobile device testing
- [ ] Performance testing (especially background images)
- [ ] User testing with various color combinations

---

## Security Considerations

### Input Validation

```typescript
// src/util/theme-validation.ts

export function sanitizeTheme(theme: any): EventTheme | null {
    if (!theme || typeof theme !== 'object') return null;
    
    const sanitized: Partial<EventTheme> = {};
    
    // Validate colors (hex only)
    const hexRegex = /^#[0-9A-Fa-f]{6}$/;
    
    if (theme.backgroundColor && hexRegex.test(theme.backgroundColor)) {
        sanitized.backgroundColor = theme.backgroundColor;
    }
    
    if (theme.accentColor && hexRegex.test(theme.accentColor)) {
        sanitized.accentColor = theme.accentColor;
    }
    
    // Validate gradient
    if (theme.backgroundGradient) {
        const grad = theme.backgroundGradient;
        if (['linear', 'radial'].includes(grad.type) && 
            Array.isArray(grad.colors) && 
            grad.colors.every((c: string) => hexRegex.test(c))) {
            sanitized.backgroundGradient = {
                type: grad.type,
                angle: typeof grad.angle === 'number' ? 
                    Math.max(0, Math.min(360, grad.angle)) : undefined,
                colors: grad.colors
            };
        }
    }
    
    // Validate pattern (whitelist)
    const allowedPatterns = ['seigaiha', 'dots', 'diagonal', 'grid', 'waves', 'hexagons'];
    if (theme.backgroundPattern && allowedPatterns.includes(theme.backgroundPattern)) {
        sanitized.backgroundPattern = theme.backgroundPattern;
    }
    
    // Validate text mode
    if (['light', 'dark', 'auto'].includes(theme.textMode)) {
        sanitized.textMode = theme.textMode;
    }
    
    // Validate opacity
    if (typeof theme.backgroundImageOpacity === 'number') {
        sanitized.backgroundImageOpacity = Math.max(0, Math.min(100, theme.backgroundImageOpacity));
    }
    
    return sanitized as EventTheme;
}
```

### Prevent CSS Injection

- Only allow predefined CSS values (hex colors, enum values)
- No custom CSS strings
- Whitelist pattern URLs
- Sanitize all user inputs before rendering

### Image Upload Security

- Reuse existing jimp pipeline for background images
- Same size/format restrictions as event cover images
- Store in `/public/events/` directory
- Validate file types and sizes

---

## Success Metrics

### Adoption Metrics

- **Theme Usage Rate**: % of events using custom themes (target: >30% within 3 months)
- **Preset vs Custom**: Ratio of preset usage to custom themes
- **Most Popular Presets**: Track which presets are most used

### Quality Metrics

- **Accessibility**: 100% of applied themes pass WCAG AA contrast
- **Performance**: Page load time with themes <300ms slower than default
- **Mobile Compatibility**: Theme rendering works on 95%+ of mobile devices

### User Feedback

- Survey organizers on theme satisfaction
- Track theme-related support requests
- Monitor social media for themed event examples

---

## Open Questions

1. **Should themes apply to event groups?** Currently scoped to individual events only.
2. **Pattern generation**: Should we generate SVG patterns server-side or ship pre-made?
3. **Theme inheritance**: Should events in a group inherit the group's theme?
4. **API exposure**: Should themes be exposed in ActivityPub JSON?

---

## Future Enhancements

- **Dark mode support**: Auto-detect system preference
- **Theme templates**: Save and reuse custom themes
- **Advanced gradients**: Multi-stop gradients, different gradient types
- **Custom fonts**: Allow Google Fonts integration
- **Theme analytics**: Show organizers how themes affect engagement
- **A/B testing**: Test different themes for the same event

---

**End of Document**
