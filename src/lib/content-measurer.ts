import { Node as ProseMirrorNode } from '@tiptap/pm/model'
import { DOMSerializer } from '@tiptap/pm/model'
import { PAGE } from './constants'

/**
 * Line measurement result
 */
export interface LineMeasurement {
  height: number
  charCount: number
  startOffset: number
  endOffset: number
}

/**
 * Block element measurement result
 */
export interface BlockMeasurement {
  naturalHeight: number
  fitsOnPage: boolean
  suggestedScale?: number
}

/**
 * ContentMeasurer - Measures ProseMirror node heights using off-screen rendering
 *
 * Uses a hidden DOM container that matches page dimensions to get accurate
 * height measurements. This is the foundation for page assignment calculations.
 */
export class ContentMeasurer {
  private measurementContainer: HTMLElement
  private serializer: DOMSerializer | null = null
  private heightCache: Map<string, number> = new Map()
  private cacheVersion = 0

  constructor(
    private config: {
      pageWidth: number
      pageContentHeight: number
    } = {
      pageWidth: PAGE.CONTENT_WIDTH_PX,
      pageContentHeight: PAGE.CONTENT_HEIGHT_PX,
    }
  ) {
    // Create off-screen measurement container
    this.measurementContainer = document.createElement('div')
    this.measurementContainer.className = 'content-measurer-container'
    this.measurementContainer.style.cssText = `
      position: absolute;
      visibility: hidden;
      left: -9999px;
      top: 0;
      width: ${this.config.pageWidth}px;
      pointer-events: none;
      font-family: 'Times New Roman', Times, serif;
      font-size: 12pt;
      line-height: 1.5;
    `
    document.body.appendChild(this.measurementContainer)
  }

  /**
   * Set the DOM serializer from the editor schema
   */
  setSerializer(serializer: DOMSerializer): void {
    this.serializer = serializer
  }

  /**
   * Increment cache version to invalidate all cached measurements
   */
  invalidateCache(): void {
    this.cacheVersion++
    this.heightCache.clear()
  }

  /**
   * Generate a cache key for a node
   */
  private getCacheKey(node: ProseMirrorNode): string {
    // Use node type and content hash for caching
    return `${this.cacheVersion}:${node.type.name}:${node.textContent.slice(0, 100)}`
  }

  /**
   * Measure a ProseMirror node's rendered height
   */
  measureNode(node: ProseMirrorNode): number {
    const cacheKey = this.getCacheKey(node)
    const cached = this.heightCache.get(cacheKey)
    if (cached !== undefined) {
      return cached
    }

    // Render node to DOM
    const dom = this.renderNodeToDOM(node)
    if (!dom) {
      return 0
    }

    // Append to measurement container and measure
    this.measurementContainer.innerHTML = ''
    this.measurementContainer.appendChild(dom)

    // Force layout
    void this.measurementContainer.offsetHeight

    const height = this.measurementContainer.scrollHeight

    // Cache the result
    this.heightCache.set(cacheKey, height)

    return height
  }

  /**
   * Measure individual lines within a paragraph for precise splitting
   */
  measureLines(node: ProseMirrorNode): LineMeasurement[] {
    if (node.type.name !== 'paragraph' || !node.textContent) {
      return [{ height: this.measureNode(node), charCount: node.textContent.length, startOffset: 0, endOffset: node.textContent.length }]
    }

    const text = node.textContent
    const lines: LineMeasurement[] = []

    // Create a span for text measurement
    const container = document.createElement('p')
    container.style.cssText = `
      margin: 0;
      padding: 0;
      font-family: 'Times New Roman', Times, serif;
      font-size: 12pt;
      line-height: 1.5;
      width: ${this.config.pageWidth}px;
    `

    this.measurementContainer.innerHTML = ''
    this.measurementContainer.appendChild(container)

    // Use a binary search approach to find line breaks
    let currentOffset = 0
    let lineStartOffset = 0

    while (currentOffset < text.length) {
      // Binary search for end of current line
      let low = currentOffset + 1
      let high = text.length
      let lineEnd = currentOffset + 1

      // Get height of single character to establish baseline
      container.textContent = text.substring(lineStartOffset, currentOffset + 1)
      void container.offsetHeight
      const singleCharHeight = container.scrollHeight

      while (low <= high) {
        const mid = Math.floor((low + high) / 2)
        container.textContent = text.substring(lineStartOffset, mid)
        void container.offsetHeight
        const currentHeight = container.scrollHeight

        if (currentHeight <= singleCharHeight) {
          lineEnd = mid
          low = mid + 1
        } else {
          high = mid - 1
        }
      }

      // Adjust to word boundary if possible
      const adjustedEnd = this.adjustToWordBoundary(text, lineEnd, lineStartOffset)

      lines.push({
        height: singleCharHeight,
        charCount: adjustedEnd - lineStartOffset,
        startOffset: lineStartOffset,
        endOffset: adjustedEnd,
      })

      lineStartOffset = adjustedEnd
      currentOffset = adjustedEnd
    }

    return lines
  }

  /**
   * Adjust a split point to a word boundary
   */
  private adjustToWordBoundary(text: string, offset: number, minOffset: number): number {
    if (offset >= text.length) return text.length

    // Look backwards for a space
    let adjusted = offset
    while (adjusted > minOffset && text[adjusted - 1] !== ' ' && text[adjusted - 1] !== '\n') {
      adjusted--
    }

    // If we couldn't find a space, use the original offset (word is too long)
    if (adjusted <= minOffset) {
      return offset
    }

    return adjusted
  }

  /**
   * Find the character offset where text should split to fit a given height
   */
  findTextSplitPoint(node: ProseMirrorNode, maxHeight: number): number {
    const lines = this.measureLines(node)
    let cumulativeHeight = 0
    let lastFittingOffset = 0

    for (const line of lines) {
      if (cumulativeHeight + line.height > maxHeight) {
        break
      }
      cumulativeHeight += line.height
      lastFittingOffset = line.endOffset
    }

    return lastFittingOffset
  }

  /**
   * Measure a block element and determine if scaling is needed
   */
  measureBlockElement(node: ProseMirrorNode): BlockMeasurement {
    const naturalHeight = this.measureNode(node)
    const fitsOnPage = naturalHeight <= this.config.pageContentHeight

    if (fitsOnPage) {
      return { naturalHeight, fitsOnPage }
    }

    // Calculate scale needed to fit
    const suggestedScale = Math.max(0.5, this.config.pageContentHeight / naturalHeight)

    return {
      naturalHeight,
      fitsOnPage,
      suggestedScale,
    }
  }

  /**
   * Render a ProseMirror node to DOM element
   */
  private renderNodeToDOM(node: ProseMirrorNode): HTMLElement | null {
    if (!this.serializer) {
      // Fallback: create a basic DOM representation
      return this.renderNodeFallback(node)
    }

    try {
      const fragment = this.serializer.serializeFragment(node.content)
      const wrapper = document.createElement('div')
      wrapper.appendChild(fragment)
      return wrapper
    } catch {
      return this.renderNodeFallback(node)
    }
  }

  /**
   * Fallback rendering when serializer is not available
   */
  private renderNodeFallback(node: ProseMirrorNode): HTMLElement {
    const wrapper = document.createElement('div')

    const render = (n: ProseMirrorNode): HTMLElement | Text => {
      if (n.isText) {
        return document.createTextNode(n.text || '')
      }

      let el: HTMLElement
      switch (n.type.name) {
        case 'paragraph':
          el = document.createElement('p')
          el.style.marginBottom = '0.75em'
          break
        case 'heading':
          const level = n.attrs.level || 1
          el = document.createElement(`h${level}`)
          break
        case 'bulletList':
          el = document.createElement('ul')
          el.style.paddingLeft = '1.5em'
          break
        case 'orderedList':
          el = document.createElement('ol')
          el.style.paddingLeft = '1.5em'
          break
        case 'listItem':
          el = document.createElement('li')
          break
        case 'blockquote':
          el = document.createElement('blockquote')
          el.style.borderLeft = '3px solid #d1d5db'
          el.style.paddingLeft = '1em'
          break
        case 'codeBlock':
          el = document.createElement('pre')
          break
        case 'horizontalRule':
          el = document.createElement('hr')
          break
        case 'image':
          const img = document.createElement('img')
          img.src = n.attrs.src || ''
          img.alt = n.attrs.alt || ''
          if (n.attrs.width) img.style.width = n.attrs.width
          return img
        default:
          el = document.createElement('div')
      }

      n.content.forEach((child) => {
        el.appendChild(render(child))
      })

      return el
    }

    if (node.isBlock) {
      wrapper.appendChild(render(node))
    } else {
      node.content.forEach((child) => {
        wrapper.appendChild(render(child))
      })
    }

    return wrapper
  }

  /**
   * Cleanup measurement container
   */
  destroy(): void {
    if (this.measurementContainer.parentElement) {
      this.measurementContainer.remove()
    }
    this.heightCache.clear()
  }
}

// Singleton instance for global use
let globalMeasurer: ContentMeasurer | null = null

export function getContentMeasurer(): ContentMeasurer {
  if (!globalMeasurer) {
    globalMeasurer = new ContentMeasurer()
  }
  return globalMeasurer
}

export function destroyContentMeasurer(): void {
  if (globalMeasurer) {
    globalMeasurer.destroy()
    globalMeasurer = null
  }
}
