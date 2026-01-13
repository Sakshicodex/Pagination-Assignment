import { useState, useEffect, useCallback } from 'react'
import { Editor } from '@tiptap/react'
import { PageAssignment } from '@/lib/paged-document'
import { paginationPluginKey } from '@/extensions/Pagination'

export interface PaginationState {
  pageCount: number
  pageAssignments: PageAssignment[]
  currentPage: number
  isCalculating: boolean
}

/**
 * Hook to access pagination state from the editor
 */
export function usePagination(editor: Editor | null): PaginationState {
  const [state, setState] = useState<PaginationState>({
    pageCount: 1,
    pageAssignments: [],
    currentPage: 0,
    isCalculating: true,
  })

  const updateState = useCallback(() => {
    if (!editor) return

    try {
      const pluginState = paginationPluginKey.getState(editor.state)

      if (pluginState) {
        const { from } = editor.state.selection

        // Find current page based on cursor position
        let currentPage = 0
        for (let i = 0; i < pluginState.pageAssignments.length; i++) {
          const pa = pluginState.pageAssignments[i]
          if (from >= pa.startPos && from <= pa.endPos) {
            currentPage = i
            break
          }
        }

        setState({
          pageCount: pluginState.pageCount,
          pageAssignments: pluginState.pageAssignments,
          currentPage,
          isCalculating: pluginState.needsRemeasure,
        })
      }
    } catch {
      // Plugin might not be ready yet
    }
  }, [editor])

  useEffect(() => {
    if (!editor) return

    // Initial update
    updateState()

    // Listen for editor updates
    editor.on('transaction', updateState)
    editor.on('selectionUpdate', updateState)

    return () => {
      editor.off('transaction', updateState)
      editor.off('selectionUpdate', updateState)
    }
  }, [editor, updateState])

  return state
}

/**
 * Hook to track which page the cursor is on
 */
export function useCursorPage(editor: Editor | null): number {
  const { currentPage } = usePagination(editor)
  return currentPage
}

/**
 * Hook to scroll to a specific page
 */
export function useScrollToPage(containerRef: React.RefObject<HTMLElement>) {
  const scrollToPage = useCallback(
    (pageIndex: number) => {
      const container = containerRef.current
      if (!container) return

      const pageElement = container.querySelector(`[data-page-index="${pageIndex}"]`)
      if (pageElement) {
        pageElement.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    },
    [containerRef]
  )

  return scrollToPage
}
