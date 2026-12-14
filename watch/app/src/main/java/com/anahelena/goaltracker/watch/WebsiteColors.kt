package com.anahelena.goaltracker.watch

/**
 * The website's Tailwind 4 colors as ARGB, so the app and the tile look like the dashboard.
 * Each name is the Tailwind class the frontend uses (frontend/src/components/GoalColumn.tsx,
 * frontend/src/pages/Dashboard.tsx), converted from Tailwind's OKLCH value to sRGB hex.
 * The app wraps them in Compose Color, the tile in protolayout argb().
 */
object WebsiteColors {
    /** bg-blue-600: the "Add Entry" button on each goal card. */
    const val BLUE_600 = 0xFF155DFC

    /** bg-gray-950: the page background. */
    const val GRAY_950 = 0xFF030712

    /** bg-gray-800: the minutes input and the entry rows. */
    const val GRAY_800 = 0xFF1E2939

    /** text-gray-400: secondary text, such as "Total entries". */
    const val GRAY_400 = 0xFF99A1AF

    /** text-white: titles and button labels. */
    const val WHITE = 0xFFFFFFFF
}
