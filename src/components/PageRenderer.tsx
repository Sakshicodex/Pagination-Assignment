'use client'

import { memo } from 'react'
import { PAGE } from '@/lib/constants'
import { PageAssignment } from '@/lib/paged-document'

interface PageRendererProps {
  pageIndex: number
  pageAssignment: PageAssignment
  isLastPage: boolean
  children: React.ReactNode
}

/**
 * PageRenderer - Renders a single page container
 *
 * This component provides the visual "paper" appearance for each page.
 * It wraps the content with proper dimensions, margins, and styling.
 */
export const PageRenderer = memo(function PageRenderer({
  pageIndex,
  pageAssignment,
  isLastPage,
  children,
}: PageRendererProps) {
  return (
    <div
      className="page-container"
      data-page-index={pageIndex}
      style={{
        width: PAGE.WIDTH_PX,
        minHeight: PAGE.HEIGHT_PX,
        background: PAGE.PAGE_COLOR,
        boxShadow: PAGE.SHADOW,
        marginBottom: isLastPage ? 0 : PAGE.GAP_PX,
        position: 'relative',
        boxSizing: 'border-box',
      }}
    >
      {/* Page number indicator */}
      <div
        className="page-number"
        style={{
          position: 'absolute',
          bottom: PAGE.MARGIN_PX / 2,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontSize: '10pt',
          color: '#9ca3af',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          pointerEvents: 'none',
        }}
      >
        {pageIndex + 1}
      </div>

      {/* Content area with margins */}
      <div
        className="page-content-area"
        style={{
          padding: PAGE.MARGIN_PX,
          minHeight: PAGE.CONTENT_HEIGHT_PX,
          boxSizing: 'border-box',
        }}
      >
        {children}
      </div>
    </div>
  )
})

/**
 * PageGap - Visual separator between pages
 */
export const PageGap = memo(function PageGap({ pageNumber }: { pageNumber: number }) {
  return (
    <div
      className="page-gap"
      style={{
        height: PAGE.GAP_PX,
        background: PAGE.BACKGROUND_COLOR,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: PAGE.WIDTH_PX,
      }}
    >
      <span
        style={{
          background: 'white',
          padding: '4px 12px',
          borderRadius: '4px',
          fontSize: '12px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          color: '#6b7280',
          boxShadow: '0 1px 2px rgba(0, 0, 0, 0.05)',
          border: '1px solid #e5e7eb',
        }}
      >
        Page {pageNumber}
      </span>
    </div>
  )
})
