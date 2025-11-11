import { IEventTheme } from "../models/Event.js";

/**
 * Sanitize and validate theme input from user
 */
export function sanitizeTheme(theme: any): IEventTheme | null {
    if (!theme || typeof theme !== "object") return null;

    const sanitized: Partial<IEventTheme> = {};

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
        if (
            ["linear", "radial"].includes(grad.type) &&
            Array.isArray(grad.colors) &&
            grad.colors.length >= 2 &&
            grad.colors.every((c: string) => hexRegex.test(c))
        ) {
            sanitized.backgroundGradient = {
                type: grad.type,
                angle:
                    typeof grad.angle === "number"
                        ? Math.max(0, Math.min(360, grad.angle))
                        : undefined,
                colors: grad.colors,
                stops: Array.isArray(grad.stops) ? grad.stops : undefined,
            };
        }
    }

    // Validate pattern (whitelist)
    const allowedPatterns = [
        "seigaiha",
        "dots",
        "diagonal",
        "grid",
        "waves",
        "hexagons",
    ];
    if (theme.backgroundPattern && allowedPatterns.includes(theme.backgroundPattern)) {
        sanitized.backgroundPattern = theme.backgroundPattern;
    }

    // Validate background image (filename only, no paths)
    if (theme.backgroundImage && typeof theme.backgroundImage === "string") {
        // Remove any path separators for security
        const safeFilename = theme.backgroundImage.replace(/[/\\]/g, "");
        if (safeFilename && safeFilename.length > 0) {
            sanitized.backgroundImage = safeFilename;
        }
    }

    // Validate text mode
    if (["light", "dark", "auto"].includes(theme.textMode)) {
        sanitized.textMode = theme.textMode as "light" | "dark" | "auto";
    }

    // Validate opacity values
    if (typeof theme.backgroundImageOpacity === "number") {
        sanitized.backgroundImageOpacity = Math.max(
            0,
            Math.min(100, theme.backgroundImageOpacity)
        );
    }

    if (typeof theme.headerOverlay === "boolean") {
        sanitized.headerOverlay = theme.headerOverlay;
    }

    if (typeof theme.headerOverlayOpacity === "number") {
        sanitized.headerOverlayOpacity = Math.max(
            0,
            Math.min(100, theme.headerOverlayOpacity)
        );
    }

    // Return null if no valid theme properties were found
    if (Object.keys(sanitized).length === 0) {
        return null;
    }

    return sanitized as IEventTheme;
}

/**
 * Parse theme from form data or JSON string
 */
export function parseThemeFromInput(input: any): IEventTheme | null {
    let themeData: any;

    // Handle JSON string
    if (typeof input === "string") {
        try {
            themeData = JSON.parse(input);
        } catch (e) {
            return null;
        }
    } else {
        themeData = input;
    }

    return sanitizeTheme(themeData);
}
