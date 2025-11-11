import { IEventTheme } from "../models/Event.js";

export const THEME_PRESETS: Record<string, IEventTheme> = {
    default: {
        accentColor: "#8b5cf6",
        backgroundColor: "#ffffff",
        textMode: "dark",
    },
    ocean: {
        backgroundGradient: {
            type: "linear",
            angle: 135,
            colors: ["#667eea", "#764ba2"],
        },
        accentColor: "#4facfe",
        textMode: "light",
    },
    sunset: {
        backgroundGradient: {
            type: "linear",
            angle: 180,
            colors: ["#ff6b6b", "#feca57", "#ee5a6f"],
        },
        accentColor: "#ff6348",
        textMode: "light",
    },
    forest: {
        backgroundGradient: {
            type: "linear",
            angle: 45,
            colors: ["#134e5e", "#71b280"],
        },
        accentColor: "#52c41a",
        textMode: "light",
    },
    minimal: {
        backgroundColor: "#f5f5f5",
        accentColor: "#000000",
        textMode: "dark",
    },
    vibrant: {
        backgroundGradient: {
            type: "radial",
            colors: ["#f093fb", "#f5576c"],
        },
        accentColor: "#eb2f96",
        textMode: "light",
    },
    professional: {
        backgroundColor: "#1e3a8a",
        accentColor: "#3b82f6",
        textMode: "light",
    },
    warm: {
        backgroundGradient: {
            type: "linear",
            angle: 90,
            colors: ["#fa709a", "#fee140"],
        },
        accentColor: "#f59e0b",
        textMode: "dark",
    },
};

export const BACKGROUND_PATTERNS: Record<string, string> = {
    seigaiha: "/images/seigaiha.png",
    dots: "/images/patterns/dots.svg",
    diagonal: "/images/patterns/diagonal.svg",
    grid: "/images/patterns/grid.svg",
    waves: "/images/patterns/waves.svg",
    hexagons: "/images/patterns/hexagons.svg",
};
