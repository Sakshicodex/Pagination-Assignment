import { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { ContentMeasurer } from './content-measurer'
import { PAGE } from './constants'

/**
 * Represents where content was split mid-element
 */
export interface SplitPoint {
  nodePos: number // Position of the node being split
  nodeType: string // 'paragraph', 'listItem', etc.
  splitOffset: number // Character offset within text where split occurs
  reason: 'overflow' | 'explicit' // Why this split happened
}

/**
 * Page assignment - which content belongs on which page
 */
export interface PageAssignment {
  pageIndex: number
  startPos: number // Document position where this page starts
  endPos: number // Document position where this page ends
  splitPoints: SplitPoint[] // Where content was split mid-element
  usedHeight: number // How much of the page is used
}

/**
 * Result of attempting to fit a node on the current page
 */
interface FitResult {
  fits: boolean
  height: number
  splitPoint?: SplitPoint
  // For split results, how much of the node fits on current page
  partialHeight?: number
}

/**
 * PagedDocument - Manages page assignments for a ProseMirror document
 *
 * This class takes a ProseMirror document and calculates which content
 * belongs on which page, including where to split content that crosses
 * page boundaries.
 */
export class PagedDocument {
  private pageAssignments: PageAssignment[] = []

  constructor(
    private doc: ProseMirrorNode,
    private measurer: ContentMeasurer,
    private config: {
      pageContentHeight: number
    } = {
      pageContentHeight: PAGE.CONTENT_HEIGHT_PX,
    }
  ) {}

  /**
   * Calculate page assignments for all content
   */
  assignContentToPages(): PageAssignment[] {
    this.pageAssignments = []

    let currentPage: PageAssignment = {
      pageIndex: 0,
      startPos: 0,
      endPos: 0,
      splitPoints: [],
      usedHeight: 0,
    }

    let docPos = 0

    // Iterate through top-level nodes
    this.doc.forEach((node, offset) => {
      const nodePos = offset
      const nodeSize = node.nodeSize
      const nodeHeight = this.measurer.measureNode(node)
      const remainingHeight = this.config.pageContentHeight - currentPage.usedHeight

      // Check if node fits on current page
      if (nodeHeight <= remainingHeight) {
        // Node fits entirely
        currentPage.usedHeight += nodeHeight
        currentPage.endPos = nodePos + nodeSize
        docPos = nodePos + nodeSize
      } else if (currentPage.usedHeight === 0) {
        // Node is first on page but doesn't fit - try to split or handle oversized
        const fitResult = this.tryFitNode(node, nodePos, this.config.pageContentHeight)

        if (fitResult.splitPoint) {
          // Content was split
          currentPage.splitPoints.push(fitResult.splitPoint)
          currentPage.usedHeight = fitResult.partialHeight || fitResult.height
          currentPage.endPos = nodePos + nodeSize

          // Move to next page for remaining content
          this.pageAssignments.push(currentPage)
          currentPage = {
            pageIndex: this.pageAssignments.length,
            startPos: nodePos, // Same node continues
            endPos: nodePos + nodeSize,
            splitPoints: [],
            usedHeight: nodeHeight - (fitResult.partialHeight || 0),
          }
        } else {
          // Oversized element - put on its own page
          currentPage.usedHeight = nodeHeight
          currentPage.endPos = nodePos + nodeSize
          this.pageAssignments.push(currentPage)
          currentPage = {
            pageIndex: this.pageAssignments.length,
            startPos: nodePos + nodeSize,
            endPos: nodePos + nodeSize,
            splitPoints: [],
            usedHeight: 0,
          }
        }
        docPos = nodePos + nodeSize
      } else {
        // Node doesn't fit - start new page
        this.pageAssignments.push(currentPage)

        currentPage = {
          pageIndex: this.pageAssignments.length,
          startPos: nodePos,
          endPos: nodePos + nodeSize,
          splitPoints: [],
          usedHeight: 0,
        }

        // Now try to fit on the new page
        if (nodeHeight <= this.config.pageContentHeight) {
          currentPage.usedHeight = nodeHeight
          currentPage.endPos = nodePos + nodeSize
        } else {
          // Still too big - try to split
          const fitResult = this.tryFitNode(node, nodePos, this.config.pageContentHeight)

          if (fitResult.splitPoint) {
            currentPage.splitPoints.push(fitResult.splitPoint)
            currentPage.usedHeight = fitResult.partialHeight || fitResult.height
            currentPage.endPos = nodePos + nodeSize
          } else {
            // Oversized - just put it on the page
            currentPage.usedHeight = nodeHeight
            currentPage.endPos = nodePos + nodeSize
          }
        }
        docPos = nodePos + nodeSize
      }
    })

    // Don't forget the last page
    if (currentPage.startPos < this.doc.content.size || this.pageAssignments.length === 0) {
      currentPage.endPos = this.doc.content.size
      this.pageAssignments.push(currentPage)
    }

    // Ensure we always have at least one page
    if (this.pageAssignments.length === 0) {
      this.pageAssignments.push({
        pageIndex: 0,
        startPos: 0,
        endPos: this.doc.content.size,
        splitPoints: [],
        usedHeight: 0,
      })
    }

    return this.pageAssignments
  }

  /**
   * Try to fit a node that's too tall for a page
   * Returns split information if the node can be split
   */
  private tryFitNode(
    node: ProseMirrorNode,
    nodePos: number,
    maxHeight: number
  ): FitResult {
    const nodeType = node.type.name

    // Handle different node types
    switch (nodeType) {
      case 'paragraph':
        return this.tryFitParagraph(node, nodePos, maxHeight)

      case 'bulletList':
      case 'orderedList':
        return this.tryFitList(node, nodePos, maxHeight)

      case 'blockquote':
        return this.tryFitBlockquote(node, nodePos, maxHeight)

      default:
        // Can't split this type
        return {
          fits: false,
          height: this.measurer.measureNode(node),
        }
    }
  }

  /**
   * Try to split a paragraph at a line boundary
   */
  private tryFitParagraph(
    node: ProseMirrorNode,
    nodePos: number,
    maxHeight: number
  ): FitResult {
    const splitOffset = this.measurer.findTextSplitPoint(node, maxHeight)

    if (splitOffset <= 0 || splitOffset >= node.textContent.length) {
      // Can't split meaningfully
      return {
        fits: false,
        height: this.measurer.measureNode(node),
      }
    }

    // Calculate heights for the two parts
    // This is approximate - we use the split point ratio
    const totalHeight = this.measurer.measureNode(node)
    const ratio = splitOffset / node.textContent.length
    const partialHeight = totalHeight * ratio

    return {
      fits: true,
      height: totalHeight,
      partialHeight,
      splitPoint: {
        nodePos,
        nodeType: 'paragraph',
        splitOffset,
        reason: 'overflow',
      },
    }
  }

  /**
   * Try to split a list at an item boundary
   */
  private tryFitList(
    node: ProseMirrorNode,
    nodePos: number,
    maxHeight: number
  ): FitResult {
    let cumulativeHeight = 0
    let lastFittingItemEnd = 0
    let fittingItems = 0

    // Measure each list item
    node.forEach((item, offset) => {
      const itemHeight = this.measurer.measureNode(item)

      if (cumulativeHeight + itemHeight <= maxHeight) {
        cumulativeHeight += itemHeight
        lastFittingItemEnd = offset + item.nodeSize
        fittingItems++
      }
    })

    if (fittingItems === 0) {
      // Can't fit even one item
      return {
        fits: false,
        height: this.measurer.measureNode(node),
      }
    }

    if (fittingItems === node.childCount) {
      // All items fit
      return {
        fits: true,
        height: cumulativeHeight,
      }
    }

    // Split after the last fitting item
    return {
      fits: true,
      height: this.measurer.measureNode(node),
      partialHeight: cumulativeHeight,
      splitPoint: {
        nodePos,
        nodeType: node.type.name,
        splitOffset: lastFittingItemEnd,
        reason: 'overflow',
      },
    }
  }

  /**
   * Try to split a blockquote
   */
  private tryFitBlockquote(
    node: ProseMirrorNode,
    nodePos: number,
    maxHeight: number
  ): FitResult {
    // Blockquotes contain paragraphs, so we try to split at paragraph boundaries
    let cumulativeHeight = 0
    let lastFittingEnd = 0
    let fittingBlocks = 0

    node.forEach((child, offset) => {
      const childHeight = this.measurer.measureNode(child)

      if (cumulativeHeight + childHeight <= maxHeight) {
        cumulativeHeight += childHeight
        lastFittingEnd = offset + child.nodeSize
        fittingBlocks++
      }
    })

    if (fittingBlocks === 0) {
      return {
        fits: false,
        height: this.measurer.measureNode(node),
      }
    }

    if (fittingBlocks === node.childCount) {
      return {
        fits: true,
        height: cumulativeHeight,
      }
    }

    return {
      fits: true,
      height: this.measurer.measureNode(node),
      partialHeight: cumulativeHeight,
      splitPoint: {
        nodePos,
        nodeType: 'blockquote',
        splitOffset: lastFittingEnd,
        reason: 'overflow',
      },
    }
  }

  /**
   * Get the page index for a given document position
   */
  getPageForPosition(docPos: number): number {
    for (const page of this.pageAssignments) {
      if (docPos >= page.startPos && docPos < page.endPos) {
        return page.pageIndex
      }
    }
    // Return last page if position is at the end
    return Math.max(0, this.pageAssignments.length - 1)
  }

  /**
   * Get page assignment for a specific page
   */
  getPageAssignment(pageIndex: number): PageAssignment | undefined {
    return this.pageAssignments[pageIndex]
  }

  /**
   * Get all page assignments
   */
  getAllAssignments(): PageAssignment[] {
    return this.pageAssignments
  }

  /**
   * Get total page count
   */
  getPageCount(): number {
    return this.pageAssignments.length
  }
}
