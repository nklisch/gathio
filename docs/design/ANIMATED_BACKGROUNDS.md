# Animated Background System Design

## Overview
This document outlines a two-tier system for adding animated visual effects to Gathio event pages. The system builds upon the existing Event Theme System to add motion and dynamic visual interest.

**Status**: Design Document  
**Related**: EVENT_THEME_SYSTEM.md  
**Target Version**: 1.10.0+

---

## Motivation

Static background patterns, while visually appealing, can feel lifeless. Subtle animation adds energy and atmosphere to event pages. Inspired by platforms like Partiful, we want to provide:

1. **Subtle, always-available animations** that enhance without distracting
2. **Optional special effects** for celebratory or themed events
3. **Performance-conscious** implementation that respects user preferences
4. **Accessibility-first** design respecting `prefers-reduced-motion`

---

## Architecture

### Tier 1: Pattern Animations (Subtle, Built-in)
Simple CSS animations applied to existing SVG patterns with minimal performance overhead.

### Tier 2: Special Effects (Optional, Advanced)
Particle-based or canvas animations overlaying the background for special occasions.

---

## Tier 1: Pattern Animations

### User Experience
- **Enable/disable toggle** in theme editor: "Animate pattern" checkbox
- Animations are **subtle and slow** (30-120 second cycles)
- **Automatic pause** when `prefers-reduced-motion: reduce` is detected
- No performance impact on page load or interaction

### Technical Implementation

#### 1.1 Data Model Extension

**File**: `src/models/Event.ts`

Extend the `IEventTheme` interface:

```typescript
interface IEventTheme {
  backgroundColor?: string;
  backgroundGradient?: {
    type: 'linear' | 'radial';
    angle?: number;
    colors: string[];
  };
  backgroundPattern?: string;
  backgroundImage?: string;
  backgroundImageOpacity?: number;
  accentColor?: string;
  textMode?: 'light' | 'dark' | 'auto';
  
  // NEW: Animation settings
  animatePattern?: boolean;  // Enable/disable pattern animation
  animationStyle?: 'drift' | 'pulse' | 'rotate' | 'wave';  // Animation type
  animationSpeed?: 'slow' | 'normal' | 'fast';  // Speed preset
}
```

**Defaults**:
- `animatePattern`: `false` (opt-in to maintain current behavior)
- `animationStyle`: `'drift'` (most universally appealing)
- `animationSpeed`: `'slow'` (60-90 second cycles)

---

#### 1.2 CSS Animation Definitions

**File**: `views/event.handlebars` (within theme `<style>` block)

Add animation keyframes and apply conditionally:

```handlebars
{{#if eventData.theme}}
<style>
/* ... existing theme styles ... */

{{#if eventData.theme.animatePattern}}
/* Respect user motion preferences */
@media (prefers-reduced-motion: no-preference) {
  
  /* Drift animation - gentle diagonal movement */
  @keyframes pattern-drift {
    0% { background-position: 0 0; }
    100% { background-position: 100px 100px; }
  }
  
  /* Pulse animation - subtle scale breathing */
  @keyframes pattern-pulse {
    0%, 100% { background-size: auto; }
    50% { background-size: 105%; }
  }
  
  /* Rotate animation - very slow spin */
  @keyframes pattern-rotate {
    0% { transform: rotate(0deg); }
    100% { transform: rotate(360deg); }
  }
  
  /* Wave animation - horizontal scroll */
  @keyframes pattern-wave {
    0% { background-position: 0 0; }
    100% { background-position: 200px 0; }
  }
  
  /* Apply animation based on style */
  main.event {
    {{#if (eq eventData.theme.animationStyle "drift")}}
    animation: pattern-drift {{getAnimationDuration eventData.theme.animationSpeed}} linear infinite;
    {{else if (eq eventData.theme.animationStyle "pulse")}}
    animation: pattern-pulse {{getAnimationDuration eventData.theme.animationSpeed}} ease-in-out infinite;
    {{else if (eq eventData.theme.animationStyle "rotate")}}
    animation: pattern-rotate {{getAnimationDuration eventData.theme.animationSpeed}} linear infinite;
    {{else if (eq eventData.theme.animationStyle "wave")}}
    animation: pattern-wave {{getAnimationDuration eventData.theme.animationSpeed}} linear infinite;
    {{/if}}
  }
}
@media (prefers-reduced-motion: reduce) {
  main.event {
    animation: none !important;
  }
}
{{/if}}
</style>
{{/if}}
```

**Speed mapping**:
- `slow`: 90s
- `normal`: 60s
- `fast`: 30s

---

#### 1.3 Handlebars Helper

**File**: `src/helpers.ts`

Add helper to convert speed enum to duration:

```typescript
getAnimationDuration: (speed: string) => {
  const durations = {
    slow: '90s',
    normal: '60s',
    fast: '30s'
  };
  return durations[speed] || '60s';
}
```

---

#### 1.4 Theme Editor UI

**File**: `views/partials/themeEditor.handlebars`

Add animation controls in the pattern section:

```handlebars
<!-- Pattern Selector -->
<div class="pattern-selector" style="display: none;">
  <label class="d-block mb-2">{{t "themes.background.selectpattern"}}</label>
  <div class="pattern-grid">
    <!-- ... existing pattern buttons ... -->
  </div>
  
  <!-- NEW: Animation controls -->
  <div class="mt-3">
    <div class="custom-control custom-checkbox">
      <input type="checkbox" class="custom-control-input" id="animatePattern">
      <label class="custom-control-label" for="animatePattern">
        {{t "themes.animation.enable"}}
      </label>
    </div>
    
    <div class="animation-controls" style="display: none;">
      <div class="form-group mt-2">
        <label for="animationStyle">{{t "themes.animation.style"}}</label>
        <select class="form-control" id="animationStyle">
          <option value="drift">{{t "themes.animation.style.drift"}}</option>
          <option value="wave">{{t "themes.animation.style.wave"}}</option>
          <option value="pulse">{{t "themes.animation.style.pulse"}}</option>
          <option value="rotate">{{t "themes.animation.style.rotate"}}</option>
        </select>
      </div>
      
      <div class="form-group">
        <label for="animationSpeed">{{t "themes.animation.speed"}}</label>
        <select class="form-control" id="animationSpeed">
          <option value="slow">{{t "themes.animation.speed.slow"}}</option>
          <option value="normal">{{t "themes.animation.speed.normal"}}</option>
          <option value="fast">{{t "themes.animation.speed.fast"}}</option>
        </select>
      </div>
    </div>
  </div>
</div>
```

**JavaScript** (within themeEditor.handlebars `<script>` section):

```javascript
// Animation controls
document.getElementById('animatePattern').addEventListener('change', function() {
  const controls = document.querySelector('.animation-controls');
  controls.style.display = this.checked ? 'block' : 'none';
  currentTheme.animatePattern = this.checked;
  if (this.checked) {
    currentTheme.animationStyle = document.getElementById('animationStyle').value;
    currentTheme.animationSpeed = document.getElementById('animationSpeed').value;
  } else {
    delete currentTheme.animationStyle;
    delete currentTheme.animationSpeed;
  }
  updatePreview();
});

document.getElementById('animationStyle').addEventListener('change', function() {
  currentTheme.animationStyle = this.value;
  updatePreview();
});

document.getElementById('animationSpeed').addEventListener('change', function() {
  currentTheme.animationSpeed = this.value;
  updatePreview();
});
```

---

#### 1.5 Localization

**File**: `locales/en.json`

Add translation keys:

```json
{
  "themes": {
    "animation": {
      "enable": "Animate pattern",
      "style": "Animation style",
      "speed": "Animation speed",
      "style": {
        "drift": "Drift (diagonal)",
        "wave": "Wave (horizontal)",
        "pulse": "Pulse (breathing)",
        "rotate": "Rotate (spin)"
      },
      "speed": {
        "slow": "Slow (subtle)",
        "normal": "Normal",
        "fast": "Fast (lively)"
      }
    }
  }
}
```

---

#### 1.6 Validation

**File**: `src/util/theme-validation.ts`

Update `sanitizeTheme` to validate animation fields:

```typescript
export function sanitizeTheme(theme: any): IEventTheme | null {
  // ... existing validation ...
  
  // Validate animation fields
  if (theme.animatePattern !== undefined) {
    sanitized.animatePattern = Boolean(theme.animatePattern);
  }
  
  if (theme.animationStyle) {
    const validStyles = ['drift', 'pulse', 'rotate', 'wave'];
    if (validStyles.includes(theme.animationStyle)) {
      sanitized.animationStyle = theme.animationStyle;
    }
  }
  
  if (theme.animationSpeed) {
    const validSpeeds = ['slow', 'normal', 'fast'];
    if (validSpeeds.includes(theme.animationSpeed)) {
      sanitized.animationSpeed = theme.animationSpeed;
    }
  }
  
  return sanitized;
}
```

---

### Testing Tier 1

**Manual Testing**:
1. Create event with pattern background
2. Enable "Animate pattern" in theme editor
3. Test each animation style
4. Test each speed setting
5. Verify preview matches final result
6. Test with `prefers-reduced-motion` enabled (should not animate)
7. Test on mobile devices (performance check)

**Browser Testing**:
- Chrome/Edge (Blink)
- Firefox (Gecko)
- Safari (WebKit)
- Mobile Safari
- Mobile Chrome

---

## Tier 2: Special Effects

### User Experience
- **Separate "Effects" section** in theme editor (like Partiful)
- **Preset effects library**: Confetti, Snow, Falling Leaves, Sparkles, Bubbles, Hearts
- **Intensity control**: Light, Medium, Heavy
- **Only visible on event view page** (not in editor preview to save resources)
- Completely optional, defaults to off

### Technical Implementation

#### 2.1 Data Model Extension

**File**: `src/models/Event.ts`

Add effects to `IEventTheme`:

```typescript
interface IEventTheme {
  // ... existing fields ...
  
  // NEW: Special effects
  effect?: {
    type: 'confetti' | 'snow' | 'leaves' | 'sparkles' | 'bubbles' | 'hearts';
    intensity: 'light' | 'medium' | 'heavy';
  };
}
```

---

#### 2.2 Effect Library Architecture

Create a new effects system using Canvas API for performance:

**File**: `public/js/modules/background-effects.js` (new file)

```javascript
/**
 * Background Effects System
 * Canvas-based particle animations for event pages
 */

class BackgroundEffect {
  constructor(canvas, type, intensity) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.type = type;
    this.intensity = intensity;
    this.particles = [];
    this.animationFrame = null;
    this.resizeCanvas();
    this.init();
  }
  
  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }
  
  init() {
    // Create particles based on intensity
    const counts = { light: 20, medium: 50, heavy: 100 };
    const count = counts[this.intensity] || 50;
    
    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle());
    }
    
    this.animate();
  }
  
  createParticle() {
    // Override in subclasses for different effect types
    return {
      x: Math.random() * this.canvas.width,
      y: Math.random() * this.canvas.height,
      vx: (Math.random() - 0.5) * 2,
      vy: Math.random() * 2 + 1,
      size: Math.random() * 5 + 2,
      opacity: Math.random() * 0.5 + 0.5,
    };
  }
  
  update(particle) {
    // Override in subclasses
    particle.y += particle.vy;
    particle.x += particle.vx;
    
    // Wrap around
    if (particle.y > this.canvas.height) {
      particle.y = -10;
      particle.x = Math.random() * this.canvas.width;
    }
  }
  
  draw(particle) {
    // Override in subclasses
    this.ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
    this.ctx.beginPath();
    this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    this.ctx.fill();
  }
  
  animate() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    this.particles.forEach(particle => {
      this.update(particle);
      this.draw(particle);
    });
    
    this.animationFrame = requestAnimationFrame(() => this.animate());
  }
  
  destroy() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }
}

// Specific effect implementations
class SnowEffect extends BackgroundEffect {
  createParticle() {
    return {
      ...super.createParticle(),
      vx: (Math.random() - 0.5) * 0.5,  // Gentle drift
      vy: Math.random() * 1 + 0.5,      // Slow fall
    };
  }
  
  draw(particle) {
    this.ctx.fillStyle = `rgba(255, 255, 255, ${particle.opacity})`;
    this.ctx.beginPath();
    this.ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    this.ctx.fill();
  }
}

class ConfettiEffect extends BackgroundEffect {
  createParticle() {
    return {
      ...super.createParticle(),
      color: `hsl(${Math.random() * 360}, 70%, 60%)`,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.1,
    };
  }
  
  update(particle) {
    super.update(particle);
    particle.rotation += particle.rotationSpeed;
  }
  
  draw(particle) {
    this.ctx.save();
    this.ctx.translate(particle.x, particle.y);
    this.ctx.rotate(particle.rotation);
    this.ctx.fillStyle = particle.color;
    this.ctx.fillRect(-particle.size/2, -particle.size/2, particle.size, particle.size * 1.5);
    this.ctx.restore();
  }
}

// Factory function
function createEffect(type, intensity) {
  const canvas = document.createElement('canvas');
  canvas.style.position = 'fixed';
  canvas.style.top = '0';
  canvas.style.left = '0';
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '1';
  document.body.insertBefore(canvas, document.body.firstChild);
  
  const effects = {
    snow: SnowEffect,
    confetti: ConfettiEffect,
    // Add more effect classes: LeavesEffect, SparklesEffect, etc.
  };
  
  const EffectClass = effects[type] || BackgroundEffect;
  return new EffectClass(canvas, type, intensity);
}

// Export
window.BackgroundEffects = { createEffect };
```

---

#### 2.3 Integration in Event View

**File**: `views/event.handlebars`

Add effect initialization at bottom of page:

```handlebars
{{#if eventData.theme.effect}}
<script src="/js/modules/background-effects.js"></script>
<script>
  // Respect motion preferences
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  
  if (!prefersReducedMotion) {
    const effectType = '{{eventData.theme.effect.type}}';
    const effectIntensity = '{{eventData.theme.effect.intensity}}';
    
    window.addEventListener('load', function() {
      window.currentEffect = window.BackgroundEffects.createEffect(effectType, effectIntensity);
    });
    
    // Cleanup on page unload
    window.addEventListener('beforeunload', function() {
      if (window.currentEffect) {
        window.currentEffect.destroy();
      }
    });
  }
</script>
{{/if}}
```

---

#### 2.4 Theme Editor UI

**File**: `views/partials/themeEditor.handlebars`

Add effects section after pattern/gradient controls:

```handlebars
<!-- Special Effects (Tier 2) -->
<div class="card mt-3">
  <div class="card-header">
    <h6 class="mb-0">{{t "themes.effects.title"}}</h6>
  </div>
  <div class="card-body">
    <div class="form-group">
      <label for="effectType">{{t "themes.effects.type"}}</label>
      <select class="form-control" id="effectType">
        <option value="">{{t "themes.effects.none"}}</option>
        <option value="confetti">🎉 {{t "themes.effects.confetti"}}</option>
        <option value="snow">❄️ {{t "themes.effects.snow"}}</option>
        <option value="leaves">🍂 {{t "themes.effects.leaves"}}</option>
        <option value="sparkles">✨ {{t "themes.effects.sparkles"}}</option>
        <option value="bubbles">🫧 {{t "themes.effects.bubbles"}}</option>
        <option value="hearts">💕 {{t "themes.effects.hearts"}}</option>
      </select>
    </div>
    
    <div class="form-group effect-intensity" style="display: none;">
      <label for="effectIntensity">{{t "themes.effects.intensity"}}</label>
      <select class="form-control" id="effectIntensity">
        <option value="light">{{t "themes.effects.intensity.light"}}</option>
        <option value="medium">{{t "themes.effects.intensity.medium"}}</option>
        <option value="heavy">{{t "themes.effects.intensity.heavy"}}</option>
      </select>
    </div>
    
    <small class="text-muted">{{t "themes.effects.help"}}</small>
  </div>
</div>
```

**JavaScript**:

```javascript
// Effect controls
document.getElementById('effectType').addEventListener('change', function() {
  const intensityControl = document.querySelector('.effect-intensity');
  
  if (this.value) {
    intensityControl.style.display = 'block';
    currentTheme.effect = {
      type: this.value,
      intensity: document.getElementById('effectIntensity').value
    };
  } else {
    intensityControl.style.display = 'none';
    delete currentTheme.effect;
  }
  
  updatePreview();
});

document.getElementById('effectIntensity').addEventListener('change', function() {
  if (currentTheme.effect) {
    currentTheme.effect.intensity = this.value;
    updatePreview();
  }
});
```

---

#### 2.5 Localization

**File**: `locales/en.json`

```json
{
  "themes": {
    "effects": {
      "title": "Special Effects",
      "type": "Effect type",
      "none": "None",
      "confetti": "Confetti",
      "snow": "Snow",
      "leaves": "Falling Leaves",
      "sparkles": "Sparkles",
      "bubbles": "Bubbles",
      "hearts": "Hearts",
      "intensity": "Intensity",
      "intensity": {
        "light": "Light (subtle)",
        "medium": "Medium",
        "heavy": "Heavy (festive)"
      },
      "help": "Special effects appear on the event page. Effects respect user motion preferences."
    }
  }
}
```

---

#### 2.6 Performance Considerations

**Optimization strategies**:

1. **Lazy loading**: Only load `background-effects.js` when effect is enabled
2. **requestAnimationFrame**: Use native browser optimization
3. **Canvas vs DOM**: Canvas is more performant than creating DOM elements
4. **Particle limits**: Cap particles based on device (detect mobile, reduce count)
5. **Pause on tab switch**: Use `document.visibilitychange` to pause when tab inactive
6. **Destroy on navigate**: Clean up animation frames to prevent memory leaks

**File**: `public/js/modules/background-effects.js` additions:

```javascript
// Add to BackgroundEffect class
init() {
  // Reduce particles on mobile
  const isMobile = /Android|webOS|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const counts = {
    light: isMobile ? 10 : 20,
    medium: isMobile ? 25 : 50,
    heavy: isMobile ? 40 : 100
  };
  
  // ... rest of init
  
  // Pause when tab not visible
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      this.pause();
    } else {
      this.resume();
    }
  });
}

pause() {
  if (this.animationFrame) {
    cancelAnimationFrame(this.animationFrame);
    this.animationFrame = null;
  }
}

resume() {
  if (!this.animationFrame) {
    this.animate();
  }
}
```

---

### Testing Tier 2

**Manual Testing**:
1. Test each effect type (confetti, snow, leaves, etc.)
2. Test each intensity level
3. Verify performance on mobile devices
4. Test with `prefers-reduced-motion` (should not show)
5. Test tab switching (should pause)
6. Test navigation (should cleanup)
7. Test with different backgrounds (patterns, gradients, colors)

**Performance Metrics**:
- Target: 60fps on desktop, 30fps on mobile
- Memory: No memory leaks on page navigation
- CPU: < 5% idle CPU usage

---

## Migration Path

### Phase 1: Tier 1 Implementation
1. Add data model fields
2. Implement CSS animations
3. Add theme editor controls
4. Test and refine

### Phase 2: Tier 2 Implementation
1. Create base effect system
2. Implement 2-3 initial effects (confetti, snow)
3. Add theme editor controls
4. Performance testing

### Phase 3: Expansion
1. Add remaining effects
2. Community contributions (custom effects?)
3. Effect presets (e.g., "Birthday Party" preset with confetti + vibrant colors)

---

## Open Questions

1. **Should effects be combinable with patterns?** Currently yes, but may be visually overwhelming
2. **Should there be seasonal auto-suggestions?** (e.g., snow effect suggested in December)
3. **Should effects have sound?** (probably not for accessibility/annoyance)
4. **Custom effect colors?** (e.g., confetti matching accent color)
5. **Effect preview in theme editor?** (resource-intensive, maybe just a static preview image)

---

## Success Metrics

- **Adoption**: % of events using Tier 1 animations
- **Performance**: No complaints about lag or battery drain
- **Accessibility**: Zero motion-triggered issues reported
- **Delight**: Qualitative user feedback on visual appeal

---

## Related Work

- **Partiful**: Inspiration for effects system
- **Stripe**: Subtle gradient animations
- **Linear**: Sophisticated background effects
- **GitHub**: Particle effects on special pages (e.g., achievements)
