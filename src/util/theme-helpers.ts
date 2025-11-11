import { IEventTheme } from "../models/Event.js";

/**
 * Convert hex color to RGB
 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
    if (!result) {
        return { r: 0, g: 0, b: 0 };
    }
    return {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
    };
}

/**
 * Convert RGB to hex color
 */
export function rgbToHex(r: number, g: number, b: number): string {
    return (
        "#" +
        [r, g, b]
            .map((x) => {
                const hex = x.toString(16);
                return hex.length === 1 ? "0" + hex : hex;
            })
            .join("")
    );
}

/**
 * Calculate relative luminance of a color
 */
export function calculateLuminance(hex: string): number {
    const rgb = hexToRgb(hex);
    const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((val) => {
        val = val / 255;
        return val <= 0.03928 ? val / 12.92 : Math.pow((val + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Calculate contrast ratio between two colors
 */
export function getContrastRatio(hex1: string, hex2: string): number {
    const lum1 = calculateLuminance(hex1);
    const lum2 = calculateLuminance(hex2);
    const lighter = Math.max(lum1, lum2);
    const darker = Math.min(lum1, lum2);
    return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Automatically determine text mode based on background color
 */
export function determineTextMode(backgroundColor: string): "light" | "dark" {
    const luminance = calculateLuminance(backgroundColor);
    return luminance > 0.5 ? "dark" : "light";
}

/**
 * Darken a hex color by a percentage
 */
export function darken(color: string, percent: number): string {
    const rgb = hexToRgb(color);
    const factor = 1 - percent / 100;
    const r = Math.round(rgb.r * factor);
    const g = Math.round(rgb.g * factor);
    const b = Math.round(rgb.b * factor);
    return rgbToHex(r, g, b);
}

/**
 * Lighten a hex color by a percentage
 */
export function lighten(color: string, percent: number): string {
    const rgb = hexToRgb(color);
    const factor = percent / 100;
    const r = Math.round(rgb.r + (255 - rgb.r) * factor);
    const g = Math.round(rgb.g + (255 - rgb.g) * factor);
    const b = Math.round(rgb.b + (255 - rgb.b) * factor);
    return rgbToHex(r, g, b);
}

/**
 * Generate CSS for a gradient
 */
export function generateGradientCSS(gradient: {
    type: "linear" | "radial";
    angle?: number;
    colors: string[];
    stops?: number[];
}): string {
    if (gradient.type === "linear") {
        const angle = gradient.angle || 180;
        const colors = gradient.colors.join(", ");
        return `linear-gradient(${angle}deg, ${colors})`;
    } else if (gradient.type === "radial") {
        const colors = gradient.colors.join(", ");
        return `radial-gradient(circle, ${colors})`;
    }
    return "";
}

/**
 * Get the URL for a background pattern
 */
export function getPatternURL(pattern: string): string {
    const patterns: Record<string, string> = {
        seigaiha: "/images/seigaiha.png",
        dots: "/images/patterns/dots.svg",
        diagonal: "/images/patterns/diagonal.svg",
        grid: "/images/patterns/grid.svg",
        waves: "/images/patterns/waves.svg",
        hexagons: "/images/patterns/hexagons.svg",
    };
    return patterns[pattern] || "/images/seigaiha.png";
}

/**
 * Validate a theme configuration
 */
export function validateTheme(
    theme: IEventTheme
): { valid: boolean; warnings: string[] } {
    const warnings: string[] = [];

    // Check contrast if both accent and background colors are set
    if (theme.accentColor && theme.backgroundColor) {
        const contrast = getContrastRatio(theme.accentColor, theme.backgroundColor);
        if (contrast < 4.5) {
            warnings.push(
                "Accent color may not have sufficient contrast with background (WCAG AA requires 4.5:1)"
            );
        }
    }

    // Check gradient colors if gradient is set
    if (theme.backgroundGradient && theme.accentColor) {
        // Check against first gradient color
        const contrast = getContrastRatio(
            theme.accentColor,
            theme.backgroundGradient.colors[0]
        );
        if (contrast < 3) {
            warnings.push(
                "Accent color may not be visible against gradient background"
            );
        }
    }

    return {
        valid: warnings.length === 0,
        warnings,
    };
}
