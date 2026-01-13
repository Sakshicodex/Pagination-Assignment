import { PAGE } from './constants'

/**
 * Calculate page count from scroll height
 * Uses the formula: pages needed to fit content including break spaces
 */
export function calculatePageCount(
  scrollHeight: number,
  pageContentHeight: number = PAGE.CONTENT_HEIGHT_PX,
  breakHeight: number = PAGE.MARGIN_PX * 2 + PAGE.GAP_PX
): number {
  if (scrollHeight <= pageContentHeight) {
    return 1
  }
  // For N pages: total height = N * pageContentHeight + (N-1) * breakHeight
  // Solving for N: N = ceil((scrollHeight + breakHeight) / (pageContentHeight + breakHeight))
  return Math.ceil((scrollHeight + breakHeight) / (pageContentHeight + breakHeight))
}

/**
 * Adjusts block elements that cross page boundaries by adding margin-top.
 * This creates whitespace at page bottoms, pushing content to next page.
 * Works like Google Docs - content never sits on page boundaries.
 *
 * Returns the final page count after all adjustments.
 */
export function adjustBlocksForPageBreaks(
  editorDom: HTMLElement,
  pageContentHeight: number = PAGE.CONTENT_HEIGHT_PX,
  breakHeight: number = PAGE.MARGIN_PX * 2 + PAGE.GAP_PX
): number {
  const MAX_ITERATIONS = 10
  let previousPageCount = 0

  for (let iteration = 0; iteration < MAX_ITERATIONS; iteration++) {
    // Step 1: Clear all previous margin adjustments
    editorDom.querySelectorAll('[data-page-margin]').forEach(el => {
      const htmlEl = el as HTMLElement
      htmlEl.style.marginTop = ''
      htmlEl.removeAttribute('data-page-margin')
    })

    // Force layout reflow to get accurate measurements
    void editorDom.offsetHeight

    // Step 2: Calculate current page count from natural content height
    const scrollHeight = editorDom.scrollHeight
    const pageCount = calculatePageCount(scrollHeight, pageContentHeight, breakHeight)

    // If single page, no adjustments needed
    if (pageCount <= 1) {
      return 1
    }

    // Prevent infinite loops - if we're oscillating, stop
    if (pageCount === previousPageCount) {
      return pageCount
    }
    previousPageCount = pageCount

    // Step 3: Get all top-level block elements (direct children only)
    const blocks = editorDom.querySelectorAll(
      ':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6, ' +
      ':scope > ul, :scope > ol, :scope > blockquote, :scope > pre, :scope > hr'
    )

    if (blocks.length === 0) {
      return pageCount
    }

    const editorRect = editorDom.getBoundingClientRect()
    let cumulativeMargin = 0
    let adjustmentsMade = false

    // Step 4: Process each block and add margin if it overlaps with a page break zone
    blocks.forEach(block => {
      const blockEl = block as HTMLElement
      const rect = blockEl.getBoundingClientRect()

      // Measured position relative to editor (without our cumulative margins)
      const measuredTop = rect.top - editorRect.top
      const measuredBottom = rect.bottom - editorRect.top

      // Effective position (where block will be after all previous margins applied)
      const effectiveTop = measuredTop + cumulativeMargin
      const effectiveBottom = measuredBottom + cumulativeMargin

      // Check each page break zone (there are pageCount - 1 breaks)
      for (let breakNum = 1; breakNum < pageCount + 5; breakNum++) { // +5 for safety margin
        // Break zone position:
        // Break 1: pageContentHeight to pageContentHeight + breakHeight
        // Break 2: 2*pageContentHeight + breakHeight to 2*pageContentHeight + 2*breakHeight
        // Break N: N*pageContentHeight + (N-1)*breakHeight to N*pageContentHeight + N*breakHeight
        const breakStart = breakNum * pageContentHeight + (breakNum - 1) * breakHeight
        const breakEnd = breakStart + breakHeight

        // If block is entirely before this break, check next break
        if (effectiveBottom <= breakStart) {
          continue
        }

        // If block starts after this break zone, check next break
        if (effectiveTop >= breakEnd) {
          continue
        }

        // Block overlaps with this break zone - push it past the zone
        // Overlap condition: effectiveTop < breakEnd AND effectiveBottom > breakStart
        if (effectiveTop < breakEnd && effectiveBottom > breakStart) {
          const marginNeeded = breakEnd - effectiveTop

          if (marginNeeded > 0) {
            blockEl.style.marginTop = `${marginNeeded}px`
            blockEl.setAttribute('data-page-margin', String(marginNeeded))
            cumulativeMargin += marginNeeded
            adjustmentsMade = true
          }
          break // Only adjust for one break per block
        }
      }
    })

    // Step 5: If no adjustments were made, we're done
    if (!adjustmentsMade) {
      void editorDom.offsetHeight
      return calculatePageCount(editorDom.scrollHeight, pageContentHeight, breakHeight)
    }

    // Step 6: Recalculate page count after adjustments
    void editorDom.offsetHeight
    const newScrollHeight = editorDom.scrollHeight
    const newPageCount = calculatePageCount(newScrollHeight, pageContentHeight, breakHeight)

    // If page count stabilized, we're done
    if (newPageCount <= pageCount) {
      return newPageCount
    }

    // Otherwise, continue iterating (page count increased, might need more adjustments)
  }

  // Max iterations reached, return current state
  console.warn('adjustBlocksForPageBreaks: max iterations reached')
  void editorDom.offsetHeight
  return calculatePageCount(editorDom.scrollHeight, pageContentHeight, breakHeight)
}

/**
 * Creates a page break element for visual separation between pages
 * This element is positioned absolutely within the editor container
 */
export function createPageBreakElement(
  pageNumber: number,
  topPosition: number
): HTMLElement {
  const wrapper = document.createElement('div')
  wrapper.className = 'page-break-widget'
  wrapper.setAttribute('data-page-number', String(pageNumber))
  wrapper.style.position = 'absolute'
  wrapper.style.top = `${topPosition}px`
  wrapper.style.left = '0'
  wrapper.style.right = '0'

  // Bottom margin of previous page (white area)
  const bottomMargin = document.createElement('div')
  bottomMargin.className = 'page-break-bottom-margin'

  // Gap between pages (gray area with page label)
  const gap = document.createElement('div')
  gap.className = 'page-break-gap'

  const label = document.createElement('span')
  label.className = 'page-break-label'
  label.textContent = `Page ${pageNumber}`
  gap.appendChild(label)

  // Top margin of next page (white area)
  const topMargin = document.createElement('div')
  topMargin.className = 'page-break-top-margin'

  wrapper.appendChild(bottomMargin)
  wrapper.appendChild(gap)
  wrapper.appendChild(topMargin)

  return wrapper
}

/**
 * Creates the pagination container with page break elements
 * The container is positioned absolutely and overlays the editor content
 */
export function createPaginationContainer(
  pageCount: number,
  pageContentHeight: number = PAGE.CONTENT_HEIGHT_PX,
  breakHeight: number = PAGE.MARGIN_PX * 2 + PAGE.GAP_PX
): HTMLElement {
  const container = document.createElement('div')
  container.className = 'pagination-container'
  container.setAttribute('data-page-count', String(pageCount))

  // Create page breaks for pages 2, 3, 4, etc.
  for (let i = 1; i < pageCount; i++) {
    // Position matches the break zone calculation in adjustBlocksForPageBreaks
    const topPosition = i * pageContentHeight + (i - 1) * breakHeight
    const pageBreak = createPageBreakElement(i + 1, topPosition)
    container.appendChild(pageBreak)
  }

  return container
}

/**
 * Updates an existing pagination container with new page count
 */
export function updatePaginationContainer(
  container: HTMLElement,
  newPageCount: number,
  pageContentHeight: number = PAGE.CONTENT_HEIGHT_PX,
  breakHeight: number = PAGE.MARGIN_PX * 2 + PAGE.GAP_PX
): void {
  const currentPageCount = parseInt(container.getAttribute('data-page-count') || '1', 10)

  if (currentPageCount === newPageCount) {
    return
  }

  container.setAttribute('data-page-count', String(newPageCount))

  if (newPageCount > currentPageCount) {
    // Add more page breaks
    for (let i = currentPageCount; i < newPageCount; i++) {
      const topPosition = i * pageContentHeight + (i - 1) * breakHeight
      const pageBreak = createPageBreakElement(i + 1, topPosition)
      container.appendChild(pageBreak)
    }
  } else {
    // Remove excess page breaks
    const pageBreaks = container.querySelectorAll('.page-break-widget')
    for (let i = pageBreaks.length - 1; i >= newPageCount - 1; i--) {
      pageBreaks[i]?.remove()
    }
  }
}
