import { Node as ProseMirrorNode, Fragment, Schema } from '@tiptap/pm/model'
import { SplitPoint } from './paged-document'

/**
 * Result of splitting a node
 */
export interface SplitResult {
  /** Content that fits on the current page */
  firstPart: ProseMirrorNode | null
  /** Content that overflows to the next page */
  secondPart: ProseMirrorNode | null
  /** Whether the split was successful */
  success: boolean
}

/**
 * Split a paragraph node at a character offset
 */
export function splitParagraph(
  node: ProseMirrorNode,
  splitOffset: number,
  schema: Schema
): SplitResult {
  if (splitOffset <= 0 || splitOffset >= node.textContent.length) {
    return { firstPart: null, secondPart: null, success: false }
  }

  try {
    const firstContent: ProseMirrorNode[] = []
    const secondContent: ProseMirrorNode[] = []
    let charCount = 0
    let splitDone = false

    node.content.forEach((child) => {
      if (child.isText && !splitDone) {
        const text = child.text || ''
        const localOffset = splitOffset - charCount

        if (localOffset <= 0) {
          // This text node is entirely in the second part
          secondContent.push(child)
        } else if (localOffset >= text.length) {
          // This text node is entirely in the first part
          firstContent.push(child)
        } else {
          // Split this text node
          const firstText = text.substring(0, localOffset)
          const secondText = text.substring(localOffset)

          if (firstText) {
            firstContent.push(schema.text(firstText, child.marks))
          }
          if (secondText) {
            secondContent.push(schema.text(secondText, child.marks))
          }
          splitDone = true
        }

        charCount += text.length
      } else if (splitDone) {
        secondContent.push(child)
      } else {
        // For non-text nodes (marks, etc.), count their text content
        const nodeText = child.textContent
        if (charCount + nodeText.length <= splitOffset) {
          firstContent.push(child)
          charCount += nodeText.length
        } else {
          // This is where we need to split within this node
          secondContent.push(child)
          splitDone = true
        }
      }
    })

    const firstPart = firstContent.length > 0
      ? node.type.create(node.attrs, Fragment.from(firstContent), node.marks)
      : null

    const secondPart = secondContent.length > 0
      ? node.type.create(node.attrs, Fragment.from(secondContent), node.marks)
      : null

    return {
      firstPart,
      secondPart,
      success: firstPart !== null || secondPart !== null,
    }
  } catch {
    return { firstPart: null, secondPart: null, success: false }
  }
}

/**
 * Split a list at an item boundary
 */
export function splitList(
  node: ProseMirrorNode,
  splitAfterItem: number,
  schema: Schema
): SplitResult {
  if (splitAfterItem <= 0 || splitAfterItem >= node.childCount) {
    return { firstPart: null, secondPart: null, success: false }
  }

  try {
    const firstItems: ProseMirrorNode[] = []
    const secondItems: ProseMirrorNode[] = []

    node.forEach((child, _offset, index) => {
      if (index < splitAfterItem) {
        firstItems.push(child)
      } else {
        secondItems.push(child)
      }
    })

    const firstPart = firstItems.length > 0
      ? node.type.create(node.attrs, Fragment.from(firstItems))
      : null

    const secondPart = secondItems.length > 0
      ? node.type.create(node.attrs, Fragment.from(secondItems))
      : null

    return {
      firstPart,
      secondPart,
      success: firstPart !== null && secondPart !== null,
    }
  } catch {
    return { firstPart: null, secondPart: null, success: false }
  }
}

/**
 * Split a blockquote at a paragraph boundary
 */
export function splitBlockquote(
  node: ProseMirrorNode,
  splitAfterParagraph: number,
  schema: Schema
): SplitResult {
  return splitList(node, splitAfterParagraph, schema) // Same logic as list
}

/**
 * Get split nodes based on a split point
 */
export function applySplit(
  doc: ProseMirrorNode,
  splitPoint: SplitPoint,
  schema: Schema
): { before: Fragment; after: Fragment } | null {
  try {
    const node = doc.nodeAt(splitPoint.nodePos)
    if (!node) {
      return null
    }

    let result: SplitResult

    switch (splitPoint.nodeType) {
      case 'paragraph':
        result = splitParagraph(node, splitPoint.splitOffset, schema)
        break
      case 'bulletList':
      case 'orderedList':
        result = splitList(node, splitPoint.splitOffset, schema)
        break
      case 'blockquote':
        result = splitBlockquote(node, splitPoint.splitOffset, schema)
        break
      default:
        return null
    }

    if (!result.success) {
      return null
    }

    // Build fragments for before and after the split point
    const beforeNodes: ProseMirrorNode[] = []
    const afterNodes: ProseMirrorNode[] = []
    let foundSplit = false

    doc.forEach((child, offset) => {
      if (offset === splitPoint.nodePos) {
        if (result.firstPart) beforeNodes.push(result.firstPart)
        if (result.secondPart) afterNodes.push(result.secondPart)
        foundSplit = true
      } else if (!foundSplit) {
        beforeNodes.push(child)
      } else {
        afterNodes.push(child)
      }
    })

    return {
      before: Fragment.from(beforeNodes),
      after: Fragment.from(afterNodes),
    }
  } catch {
    return null
  }
}

/**
 * Calculate how many list items fit within a given height
 */
export function calculateListItemsFitting(
  node: ProseMirrorNode,
  itemHeights: number[],
  maxHeight: number
): number {
  let cumulativeHeight = 0
  let fittingItems = 0

  for (let i = 0; i < itemHeights.length; i++) {
    if (cumulativeHeight + itemHeights[i] <= maxHeight) {
      cumulativeHeight += itemHeights[i]
      fittingItems++
    } else {
      break
    }
  }

  return fittingItems
}

/**
 * Determine the best strategy for handling an oversized element
 */
export type OversizedStrategy =
  | { type: 'scale'; scale: number }
  | { type: 'split'; splitPoint: SplitPoint }
  | { type: 'overflow' } // Allow it to overflow (last resort)
  | { type: 'move' } // Move entirely to next page

export function determineOversizedStrategy(
  node: ProseMirrorNode,
  nodePos: number,
  nodeHeight: number,
  pageHeight: number,
  currentPageUsedHeight: number
): OversizedStrategy {
  const remainingHeight = pageHeight - currentPageUsedHeight

  // If we're at the start of a page and it still doesn't fit
  if (currentPageUsedHeight === 0) {
    // For images, suggest scaling
    if (node.type.name === 'image') {
      const scale = Math.max(0.5, pageHeight / nodeHeight)
      return { type: 'scale', scale }
    }

    // For splittable content, try to split
    if (['paragraph', 'bulletList', 'orderedList', 'blockquote'].includes(node.type.name)) {
      // Estimate split point based on height ratio
      const ratio = pageHeight / nodeHeight
      const estimatedSplitOffset = Math.floor(node.textContent.length * ratio)

      return {
        type: 'split',
        splitPoint: {
          nodePos,
          nodeType: node.type.name,
          splitOffset: estimatedSplitOffset,
          reason: 'overflow',
        },
      }
    }

    // Last resort: allow overflow
    return { type: 'overflow' }
  }

  // If there's content already on the page, move this node to the next page
  return { type: 'move' }
}
