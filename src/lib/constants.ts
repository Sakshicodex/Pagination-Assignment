/**
 * Page dimensions for US Letter size at 96 DPI
 *
 * US Letter: 8.5" × 11"
 * Standard margins: 1" on all sides
 * Content area: 6.5" × 9"
 *
 * At 96 DPI (standard screen resolution):
 * - 1 inch = 96 pixels
 */

export const PAGE = {
  // Dimensions in inches
  WIDTH_INCHES: 8.5,
  HEIGHT_INCHES: 11,
  MARGIN_INCHES: 1,
  CONTENT_WIDTH_INCHES: 6.5,
  CONTENT_HEIGHT_INCHES: 9,

  // DPI (dots per inch) - standard screen resolution
  DPI: 96,

  // Dimensions in pixels (at 96 DPI)
  WIDTH_PX: 816,           // 8.5 * 96
  HEIGHT_PX: 1056,         // 11 * 96
  MARGIN_PX: 96,           // 1 * 96
  CONTENT_WIDTH_PX: 624,   // 6.5 * 96
  CONTENT_HEIGHT_PX: 864,  // 9 * 96

  // Visual styling
  GAP_PX: 40,              // Gap between pages for visual separation
  BACKGROUND_COLOR: '#e5e7eb',  // Gray background (Tailwind gray-200)
  PAGE_COLOR: '#ffffff',        // White page
  SHADOW: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
} as const

// Type for page configuration
export type PageConfig = typeof PAGE
