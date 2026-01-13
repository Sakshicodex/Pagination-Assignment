import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet, EditorView } from '@tiptap/pm/view'
import { PAGE } from '@/lib/constants'
import type { Node as PMNode } from '@tiptap/pm/model'

export const paginationPluginKey = new PluginKey('pagination')
const lineBreakKey = new PluginKey<DecorationSet>('lineBreakDecoration')

// Declare custom commands for TypeScript
declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    pagination: {
      setHeaderConfig: (config: HeaderFooterConfig | undefined) => ReturnType
      setFooterConfig: (config: HeaderFooterConfig | undefined) => ReturnType
      updatePaginationOptions: (options: Partial<PaginationOptions>) => ReturnType
    }
  }
}

export interface HeaderFooterConfig {
  left?: string
  center?: string
  right?: string
  showPageNumber?: boolean
  pageNumberPosition?: 'left' | 'center' | 'right'
}

export interface PaginationOptions {
  pageHeight: number
  pageWidth: number
  pageGap: number
  marginTop: number
  marginBottom: number
  marginLeft: number
  marginRight: number
  contentMarginTop: number
  contentMarginBottom: number
  gapBackground: string
  pageBackground: string
  gapBorderColor: string
  // Header/Footer configuration
  headerConfig?: HeaderFooterConfig
  footerConfig?: HeaderFooterConfig
  headerHeight: number
  footerHeight: number
}

export interface PaginationStorage extends PaginationOptions {
  pageCount: number
}

const defaultOptions: PaginationOptions = {
  pageHeight: PAGE.HEIGHT_PX,
  pageWidth: PAGE.WIDTH_PX,
  pageGap: PAGE.GAP_PX,
  marginTop: PAGE.MARGIN_PX,
  marginBottom: PAGE.MARGIN_PX,
  marginLeft: PAGE.MARGIN_PX,
  marginRight: PAGE.MARGIN_PX,
  contentMarginTop: 0,
  contentMarginBottom: 0,
  gapBackground: PAGE.BACKGROUND_COLOR,
  pageBackground: PAGE.PAGE_COLOR,
  gapBorderColor: '#e5e7eb',
  // Header/Footer defaults
  headerConfig: undefined,
  footerConfig: {
    showPageNumber: true,
    pageNumberPosition: 'center',
  },
  headerHeight: 0,
  footerHeight: 24,
}

/**
 * Build decorations for line breaks to make them clear floats
 */
function buildLineBreakDecorations(doc: PMNode): DecorationSet {
  const decorations: Decoration[] = []

  doc.descendants((node, pos) => {
    if (node.type.name === 'hardBreak') {
      const afterPos = pos + 1
      const widget = Decoration.widget(afterPos, () => {
        const el = document.createElement('span')
        el.classList.add('line-break-decoration')
        return el
      })
      decorations.push(widget)
    }
  })

  return DecorationSet.create(doc, decorations)
}

/**
 * Get existing page count from DOM
 */
function getExistingPageCount(view: EditorView): number {
  const paginationEl = view.dom.querySelector('[data-pagination]')
  if (paginationEl) {
    return paginationEl.children.length
  }
  return 0
}

/**
 * Calculate content height for a page
 */
function getContentHeight(options: PaginationOptions) {
  const headerH = options.headerConfig ? options.headerHeight : 0
  const footerH = options.footerConfig ? options.footerHeight : 0
  const pageHeaderHeight = options.contentMarginTop + options.marginTop + headerH
  const pageFooterHeight = options.contentMarginBottom + options.marginBottom + footerH
  const pageContentHeight = options.pageHeight - pageHeaderHeight - pageFooterHeight
  return { pageHeaderHeight, pageFooterHeight, pageContentHeight, headerH, footerH }
}

/**
 * Calculate how many pages are needed based on content height
 */
function calculatePageCount(view: EditorView, options: PaginationOptions): number {
  const editorDom = view.dom
  const { pageContentHeight } = getContentHeight(options)

  const paginationEl = editorDom.querySelector('[data-pagination]')
  const currentPageCount = getExistingPageCount(view)

  if (paginationEl && currentPageCount > 0) {
    const lastElementOfEditor = editorDom.lastElementChild
    const lastPageBreak = paginationEl.lastElementChild?.querySelector('.breaker')

    if (lastElementOfEditor && lastPageBreak) {
      const lastElementRect = lastElementOfEditor.getBoundingClientRect()
      const lastPageBreakRect = lastPageBreak.getBoundingClientRect()
      const overflow = lastElementRect.bottom - lastPageBreakRect.bottom

      if (overflow > 0) {
        // Need more pages
        const additionalPages = Math.ceil(overflow / pageContentHeight)
        return currentPageCount + additionalPages
      } else {
        const lpFrom = -10
        const lpTo = -(options.pageHeight - 10)
        if (overflow > lpTo && overflow < lpFrom) {
          return currentPageCount
        } else if (overflow < lpTo) {
          // Can remove pages
          const pageHeightOnRemove = options.pageHeight + options.pageGap
          const removePages = Math.floor(Math.abs(overflow) / pageHeightOnRemove)
          return Math.max(1, currentPageCount - removePages)
        }
        return currentPageCount
      }
    }
    return 1
  }

  // Initial calculation - simple division
  const editorHeight = editorDom.scrollHeight
  const pageCount = Math.ceil(editorHeight / pageContentHeight)
  return Math.max(1, pageCount)
}

/**
 * Refresh page container min-height
 */
function refreshPage(targetNode: HTMLElement) {
  const paginationEl = targetNode.querySelector('[data-pagination]')
  if (paginationEl) {
    const lastPageBreak = paginationEl.lastElementChild?.querySelector('.breaker') as HTMLElement
    if (lastPageBreak) {
      const minHeight = lastPageBreak.offsetTop + lastPageBreak.offsetHeight
      targetNode.style.minHeight = `calc(${minHeight}px + 2px)`
    }
  }
}

/**
 * Update CSS variables on the editor element
 */
function updateCssVariables(targetNode: HTMLElement, options: PaginationOptions) {
  targetNode.style.setProperty('--page-height', `${options.pageHeight}px`)
  targetNode.style.setProperty('--page-width', `${options.pageWidth}px`)
  targetNode.style.setProperty('--margin-top', `${options.marginTop}px`)
  targetNode.style.setProperty('--margin-bottom', `${options.marginBottom}px`)
  targetNode.style.setProperty('--margin-left', `${options.marginLeft}px`)
  targetNode.style.setProperty('--margin-right', `${options.marginRight}px`)
  targetNode.style.setProperty('--content-margin-top', `${options.contentMarginTop}px`)
  targetNode.style.setProperty('--content-margin-bottom', `${options.contentMarginBottom}px`)
  targetNode.style.setProperty('--page-gap', `${options.pageGap}px`)
  targetNode.style.setProperty('--gap-border-color', options.gapBorderColor)
}

/**
 * Create content for header/footer section
 */
function createHeaderFooterContent(
  config: HeaderFooterConfig | undefined,
  pageNumber: number,
  totalPages: number
): string {
  if (!config) return ''

  const replacePageVars = (text: string | undefined) => {
    if (!text) return ''
    return text
      .replace(/\{page\}/g, String(pageNumber))
      .replace(/\{pages\}/g, String(totalPages))
      .replace(/\{date\}/g, new Date().toLocaleDateString())
  }

  const leftContent = replacePageVars(config.left) || ''
  const centerContent = replacePageVars(config.center) || ''
  const rightContent = replacePageVars(config.right) || ''

  // Handle page number placement
  let pageNumHtml = ''
  if (config.showPageNumber) {
    pageNumHtml = `<span class="page-number"></span>`
  }

  // Build the three sections
  let leftHtml = leftContent
  let centerHtml = centerContent
  let rightHtml = rightContent

  if (config.showPageNumber) {
    switch (config.pageNumberPosition) {
      case 'left':
        leftHtml = pageNumHtml + (leftContent ? ` ${leftContent}` : '')
        break
      case 'right':
        rightHtml = (rightContent ? `${rightContent} ` : '') + pageNumHtml
        break
      case 'center':
      default:
        centerHtml = centerContent ? `${centerContent} - ${pageNumHtml}` : pageNumHtml
        break
    }
  }

  return `
    <span class="hf-left" style="flex: 1; text-align: left;">${leftHtml}</span>
    <span class="hf-center" style="flex: 1; text-align: center;">${centerHtml}</span>
    <span class="hf-right" style="flex: 1; text-align: right;">${rightHtml}</span>
  `
}

/**
 * Create page footer element
 */
function createFooter(options: PaginationOptions, pageNumber: number = 1, totalPages: number = 1): HTMLElement {
  const footer = document.createElement('div')
  footer.className = 'page-footer'
  footer.style.paddingTop = `var(--content-margin-bottom)`
  footer.style.paddingBottom = `var(--margin-bottom)`
  footer.style.display = 'flex'
  footer.style.justifyContent = 'space-between'
  footer.style.alignItems = 'flex-end'
  footer.style.width = '100%'
  footer.style.fontSize = '10px'
  footer.style.color = '#6b7280'
  footer.style.fontFamily = 'system-ui, -apple-system, sans-serif'

  if (options.footerConfig) {
    footer.innerHTML = createHeaderFooterContent(options.footerConfig, pageNumber, totalPages)
  } else {
    // Default: just page number in center
    footer.innerHTML = `
      <span class="hf-left" style="flex: 1;"></span>
      <span class="hf-center" style="flex: 1; text-align: center;"><span class="page-number"></span></span>
      <span class="hf-right" style="flex: 1;"></span>
    `
  }

  return footer
}

/**
 * Create page header element
 */
function createHeader(options: PaginationOptions, pageNumber: number = 1, totalPages: number = 1): HTMLElement {
  const header = document.createElement('div')
  header.className = 'page-header'
  header.style.paddingBottom = `var(--content-margin-top)`
  header.style.paddingTop = `var(--margin-top)`
  header.style.width = '100%'
  header.style.display = 'flex'
  header.style.justifyContent = 'space-between'
  header.style.alignItems = 'flex-start'
  header.style.fontSize = '10px'
  header.style.color = '#6b7280'
  header.style.fontFamily = 'system-ui, -apple-system, sans-serif'
  header.style.minHeight = options.headerConfig ? `${options.headerHeight}px` : '0'

  if (options.headerConfig) {
    header.innerHTML = createHeaderFooterContent(options.headerConfig, pageNumber, totalPages)
  }

  return header
}

/**
 * Create a single page break element
 */
function createPageBreak(
  options: PaginationOptions,
  isFirstPage: boolean,
  pageNumber: number,
  totalPages: number
): HTMLElement {
  const { pageHeaderHeight, pageContentHeight } = getContentHeight(options)

  // Container for this page's break
  const container = document.createElement('div')
  container.className = 'page-break'
  container.setAttribute('data-page', String(pageNumber))

  // The "page" div creates vertical space via margin-top
  // float:left + clear:both makes each one stack below the previous
  const page = document.createElement('div')
  page.className = 'page-spacer'
  page.style.position = 'relative'
  page.style.float = 'left'
  page.style.clear = 'both'
  // NO explicit width or height - let browser handle it

  // CRITICAL FIX: First page needs header height + content height
  // Other pages just need content height
  const marginTop = isFirstPage
    ? `calc(${pageHeaderHeight}px + ${pageContentHeight}px)`
    : `${pageContentHeight}px`

  // Use CSS variable with fallback
  page.style.marginTop = isFirstPage
    ? `var(--page-content-first, ${marginTop})`
    : `var(--page-content-general, ${marginTop})`

  // The visual break between pages (footer, gap, header)
  const breaker = document.createElement('div')
  breaker.className = 'breaker'
  breaker.style.width = `calc(100% + var(--margin-left) + var(--margin-right))`
  breaker.style.marginLeft = `calc(-1 * var(--margin-left))`
  breaker.style.marginRight = `calc(-1 * var(--margin-right))`
  breaker.style.position = 'relative'
  breaker.style.float = 'left'
  breaker.style.clear = 'both'
  breaker.style.left = '0px'
  breaker.style.right = '0px'
  breaker.style.zIndex = '2'

  // Footer area - page number is the current page (pageNumber)
  const footer = createFooter(options, pageNumber, totalPages)

  // Gap between pages
  const gap = document.createElement('div')
  gap.className = 'pagination-gap'
  gap.style.height = `var(--page-gap)`
  gap.style.borderTop = '1px solid'
  gap.style.borderBottom = '1px solid'
  gap.style.borderLeft = '1px solid'
  gap.style.borderRight = '1px solid'
  gap.style.borderColor = `var(--gap-border-color)`
  gap.style.position = 'relative'
  gap.style.width = 'calc(100% + 2px)'
  gap.style.left = '-1px'
  gap.style.backgroundColor = options.gapBackground
  gap.style.display = 'flex'
  gap.style.alignItems = 'center'
  gap.style.justifyContent = 'center'
  gap.innerHTML = `
    <span style="
      background: white;
      padding: 4px 12px;
      border-radius: 4px;
      font-size: 12px;
      color: #6b7280;
      border: 1px solid #e5e7eb;
      font-family: system-ui, -apple-system, sans-serif;
    ">Page <span class="page-number-next"></span></span>
  `

  // Header area - next page number (pageNumber + 1)
  const header = createHeader(options, pageNumber + 1, totalPages)

  breaker.appendChild(footer)
  breaker.appendChild(gap)
  breaker.appendChild(header)

  container.appendChild(page)
  container.appendChild(breaker)

  return container
}

/**
 * Create all page decorations
 */
function createPaginationDecorations(options: PaginationOptions): Decoration[] {
  // Main pagination widget - receives view to calculate page count dynamically
  const pageWidget = Decoration.widget(
    0,
    (view) => {
      const pageCount = calculatePageCount(view, options)

      // Container - NO special styling, just a plain div
      const container = document.createElement('div')
      container.setAttribute('data-pagination', 'true')
      container.id = 'pages'
      container.className = 'pages-wrapper'

      const fragment = document.createDocumentFragment()

      for (let i = 0; i < pageCount; i++) {
        const pageBreak = createPageBreak(options, i === 0, i + 1, pageCount)
        fragment.appendChild(pageBreak)
      }

      container.appendChild(fragment)
      return container
    },
    { side: -1 }
  )

  // First page header widget
  const firstHeaderWidget = Decoration.widget(
    0,
    (view) => {
      const pageCount = calculatePageCount(view, options)
      const header = createHeader(options, 1, pageCount)
      header.classList.add('first-page-header')
      return header
    },
    { side: -1 }
  )

  return [pageWidget, firstHeaderWidget]
}

export const Pagination = Extension.create<PaginationOptions, PaginationStorage>({
  name: 'pagination',

  addOptions() {
    return defaultOptions
  },

  addStorage() {
    return {
      ...defaultOptions,
      pageCount: 1,
    }
  },

  onCreate() {
    const dom = this.editor.view.dom

    // Add pagination class and base styles
    dom.classList.add('with-pagination')
    dom.style.border = `1px solid var(--gap-border-color)`
    dom.style.paddingLeft = `var(--margin-left)`
    dom.style.paddingRight = `var(--margin-right)`
    dom.style.width = `var(--page-width)`
    dom.style.background = this.options.pageBackground
    dom.style.boxShadow = PAGE.SHADOW

    // Set CSS variables
    updateCssVariables(dom, this.options)

    // Inject CSS for counters and styling
    if (!document.querySelector('[data-pagination-styles]')) {
      const style = document.createElement('style')
      style.setAttribute('data-pagination-styles', '')
      style.textContent = `
        /* Counter setup */
        .with-pagination,
        .with-pagination .first-page-header {
          counter-reset: page-counter page-counter-plus 1;
        }
        .with-pagination .page-break {
          counter-increment: page-counter page-counter-plus;
        }
        .with-pagination .page-number::before {
          content: counter(page-counter);
        }
        .with-pagination .page-number-next::before {
          content: counter(page-counter-plus);
        }

        /* Hide last page break visual */
        .with-pagination .page-break:last-child .pagination-gap {
          display: none;
        }
        .with-pagination .page-break:last-child .page-header {
          display: none;
        }

        /* Line break clearing - CRITICAL for float layout */
        .with-pagination *:has(>br.ProseMirror-trailingBreak:only-child) {
          display: table;
          width: 100%;
        }
        .with-pagination .line-break-decoration {
          display: table;
          width: 100%;
        }

        /* Header/footer styling */
        .with-pagination .page-header,
        .with-pagination .page-footer {
          width: 100%;
        }
        .with-pagination .page-header {
          display: inline-flex;
          justify-content: space-between;
          max-height: calc(calc(var(--page-height) * 0.45) - var(--margin-top) - var(--content-margin-top));
          overflow-y: hidden;
        }
        .with-pagination .page-footer {
          display: inline-flex;
          justify-content: space-between;
          max-height: calc(calc(var(--page-height) * 0.45) - var(--margin-bottom) - var(--content-margin-bottom));
          overflow-y: hidden;
        }
        .with-pagination .first-page-header {
          padding-bottom: var(--content-margin-top);
          padding-top: var(--margin-top);
        }

        /* Table handling */
        .with-pagination table {
          border-collapse: collapse;
          width: 100%;
          display: contents;
        }
        .with-pagination table tbody {
          display: table;
          max-height: var(--max-content-child-height, 300px);
          overflow-y: auto;
        }
        .with-pagination table tbody > tr {
          display: table-row !important;
        }
        .with-pagination table tr td,
        .with-pagination table tr th {
          word-break: break-all;
        }
      `
      document.head.appendChild(style)
    }

    refreshPage(dom)
  },

  addCommands() {
    return {
      setHeaderConfig: (config: HeaderFooterConfig | undefined) => ({ editor, tr, dispatch }) => {
        this.options.headerConfig = config
        this.options.headerHeight = config ? 24 : 0
        if (dispatch) {
          tr.setMeta(paginationPluginKey, { update: true })
            .setMeta('addToHistory', false)
          dispatch(tr)
        }
        return true
      },
      setFooterConfig: (config: HeaderFooterConfig | undefined) => ({ editor, tr, dispatch }) => {
        this.options.footerConfig = config
        this.options.footerHeight = config ? 24 : 0
        if (dispatch) {
          tr.setMeta(paginationPluginKey, { update: true })
            .setMeta('addToHistory', false)
          dispatch(tr)
        }
        return true
      },
      updatePaginationOptions: (options: Partial<PaginationOptions>) => ({ editor, tr, dispatch }) => {
        Object.assign(this.options, options)
        if (dispatch) {
          tr.setMeta(paginationPluginKey, { update: true })
            .setMeta('addToHistory', false)
          dispatch(tr)
        }
        return true
      },
    }
  },

  addProseMirrorPlugins() {
    const extension = this

    return [
      // Main pagination plugin
      new Plugin({
        key: paginationPluginKey,

        state: {
          init(_, state) {
            // Create decorations immediately
            const decorations = createPaginationDecorations(extension.options)
            return {
              decorations: DecorationSet.create(state.doc, decorations),
            }
          },

          apply(tr, value, oldState, newState) {
            const pageCount = extension.storage.pageCount
            const currentPageCount = getExistingPageCount(extension.editor.view)

            // Check if we need to recreate decorations
            const needsUpdate =
              (pageCount > 1 ? pageCount : 1) !== currentPageCount ||
              tr.getMeta(paginationPluginKey)

            if (needsUpdate) {
              updateCssVariables(extension.editor.view.dom, extension.options)
              const decorations = createPaginationDecorations(extension.options)
              return {
                decorations: DecorationSet.create(newState.doc, decorations),
              }
            }

            return value
          },
        },

        props: {
          decorations(state) {
            return this.getState(state)?.decorations ?? DecorationSet.empty
          },
        },

        view(editorView) {
          return {
            update(view) {
              const pageCount = calculatePageCount(view, extension.options)
              const currentPageCount = getExistingPageCount(view)

              if (currentPageCount !== pageCount) {
                extension.storage.pageCount = pageCount
                requestAnimationFrame(() => {
                  const tr = view.state.tr
                    .setMeta(paginationPluginKey, { update: true })
                    .setMeta('addToHistory', false) // Don't add pagination updates to undo history
                  view.dispatch(tr)
                })
                return
              }

              // Update CSS variables for dynamic height adjustment
              const { pageHeaderHeight, pageContentHeight } = getContentHeight(extension.options)
              const firstPageHeight = pageHeaderHeight + pageContentHeight
              view.dom.style.setProperty('--page-content-first', `${firstPageHeight}px`)
              view.dom.style.setProperty('--page-content-general', `${pageContentHeight}px`)
              view.dom.style.setProperty('--max-content-child-height', `${pageContentHeight - 10}px`)

              refreshPage(view.dom)
            },
          }
        },
      }),

      // Line break decoration plugin - makes content clear floats properly
      new Plugin<DecorationSet>({
        key: lineBreakKey,

        state: {
          init(_, state) {
            return buildLineBreakDecorations(state.doc)
          },

          apply(tr, old) {
            if (tr.docChanged) {
              return buildLineBreakDecorations(tr.doc)
            }
            return old
          },
        },

        props: {
          decorations(state) {
            return lineBreakKey.getState(state) ?? DecorationSet.empty
          },
        },
      }),
    ]
  },
})

// Helper to get page count from editor
export function getPageCount(editor: { storage?: { pagination?: PaginationStorage } } | null): number {
  return editor?.storage?.pagination?.pageCount ?? 1
}
