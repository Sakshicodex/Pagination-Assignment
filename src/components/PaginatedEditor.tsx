'use client'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import { useState, useEffect } from 'react'
import { Toolbar } from './Toolbar'
import { Pagination, getPageCount } from '@/extensions/Pagination'
import { PAGE } from '@/lib/constants'

export function PaginatedEditor() {
  const [pageCount, setPageCount] = useState(1)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
        alignments: ['left', 'center', 'right', 'justify'],
      }),
      Placeholder.configure({ placeholder: 'Start typing your document...' }),
      Pagination,
    ],
    content: '',
    editorProps: {
      attributes: {
        class: 'focus:outline-none',
      },
    },
    immediatelyRender: false,
  })

  // Track page count from editor storage
  useEffect(() => {
    if (!editor) return

    const updatePageCount = () => {
      const count = getPageCount(editor)
      setPageCount(count)
    }

    updatePageCount()
    editor.on('transaction', updatePageCount)
    return () => { editor.off('transaction', updatePageCount) }
  }, [editor])

  return (
    <div className="min-h-screen flex flex-col" style={{ background: PAGE.BACKGROUND_COLOR }}>
      <Toolbar editor={editor} pageCount={pageCount} />

      <div className="flex-1 overflow-auto py-8">
        <div className="flex justify-center px-4">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  )
}
