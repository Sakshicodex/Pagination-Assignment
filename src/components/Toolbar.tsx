'use client'

import { Editor } from '@tiptap/react'
import { useState, useCallback } from 'react'
import { HeaderFooterModal } from './HeaderFooterModal'
import type { HeaderFooterConfig } from '@/extensions/Pagination'

interface ToolbarProps {
  editor: Editor | null
  pageCount: number
}

/**
 * Formatting toolbar for the editor
 *
 * Includes:
 * - Text formatting (Bold, Italic, Underline, Strikethrough)
 * - Headings (H1, H2, H3)
 * - Lists (Bullet, Numbered)
 * - Text alignment (Left, Center, Right, Justify)
 * - Undo/Redo
 * - Page count indicator
 */
export function Toolbar({ editor, pageCount }: ToolbarProps) {
  const [showHeaderFooterModal, setShowHeaderFooterModal] = useState(false)

  // Get current header/footer config from editor storage
  const getHeaderConfig = useCallback((): HeaderFooterConfig | undefined => {
    return editor?.storage?.pagination?.headerConfig
  }, [editor])

  const getFooterConfig = useCallback((): HeaderFooterConfig | undefined => {
    return editor?.storage?.pagination?.footerConfig
  }, [editor])

  // Handle print
  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  // Handle PDF export (using browser's print to PDF)
  const handleExportPDF = useCallback(() => {
    // Create a hidden iframe for printing
    const printContent = document.querySelector('.ProseMirror')
    if (!printContent) return

    const printWindow = window.open('', '_blank')
    if (!printWindow) {
      alert('Please allow popups to export PDF')
      return
    }

    // Get all stylesheets
    const styles = Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return Array.from(sheet.cssRules)
            .map((rule) => rule.cssText)
            .join('\n')
        } catch {
          // External stylesheets might throw CORS errors
          if (sheet.href) {
            return `@import url("${sheet.href}");`
          }
          return ''
        }
      })
      .join('\n')

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Document Export</title>
          <style>
            ${styles}

            @media print {
              @page {
                size: letter;
                margin: 0;
              }
              body {
                margin: 0;
                padding: 0;
              }
              .ProseMirror {
                width: 8.5in !important;
                padding: 1in !important;
                margin: 0 !important;
                box-shadow: none !important;
                border: none !important;
              }
              .pagination-gap,
              .page-break .breaker {
                display: none !important;
              }
            }

            body {
              margin: 0;
              padding: 20px;
              display: flex;
              justify-content: center;
              background: #f0f0f0;
            }
            .ProseMirror {
              background: white;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
          </style>
        </head>
        <body>
          ${printContent.outerHTML}
          <script>
            window.onload = function() {
              setTimeout(function() {
                window.print();
                window.onafterprint = function() {
                  window.close();
                };
              }, 250);
            };
          </script>
        </body>
      </html>
    `)
    printWindow.document.close()
  }, [])

  // Handle header/footer save
  const handleHeaderFooterSave = useCallback(
    (header: HeaderFooterConfig | undefined, footer: HeaderFooterConfig | undefined) => {
      if (!editor) return

      // Use commands to update header/footer - cast to any for dynamic commands
      const editorCommands = editor.commands as any
      if (editorCommands.setHeaderConfig) {
        editorCommands.setHeaderConfig(header)
      }
      if (editorCommands.setFooterConfig) {
        editorCommands.setFooterConfig(footer)
      }
    },
    [editor]
  )

  if (!editor) {
    return null
  }

  const ToolbarButton = ({
    onClick,
    isActive = false,
    disabled = false,
    children,
    title,
  }: {
    onClick: () => void
    isActive?: boolean
    disabled?: boolean
    children: React.ReactNode
    title: string
  }) => (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`
        px-3 py-1.5 text-sm font-medium rounded transition-colors
        ${isActive
          ? 'bg-gray-200 text-gray-900'
          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        }
        ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
      `}
    >
      {children}
    </button>
  )

  const Divider = () => (
    <div className="w-px h-6 bg-gray-300 mx-1" />
  )

  return (
    <div className="sticky top-0 z-20 bg-white border-b border-gray-200 shadow-sm">
      <div className="max-w-5xl mx-auto px-4 py-2 flex items-center gap-1 flex-wrap">
        {/* Undo/Redo */}
        <ToolbarButton
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo (Ctrl+Z)"
        >
          ↶
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo (Ctrl+Y)"
        >
          ↷
        </ToolbarButton>

        <Divider />

        {/* Text formatting */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBold().run()}
          isActive={editor.isActive('bold')}
          title="Bold (Ctrl+B)"
        >
          <strong>B</strong>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleItalic().run()}
          isActive={editor.isActive('italic')}
          title="Italic (Ctrl+I)"
        >
          <em>I</em>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          isActive={editor.isActive('underline')}
          title="Underline (Ctrl+U)"
        >
          <span className="underline">U</span>
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleStrike().run()}
          isActive={editor.isActive('strike')}
          title="Strikethrough"
        >
          <span className="line-through">S</span>
        </ToolbarButton>

        <Divider />

        {/* Headings */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          isActive={editor.isActive('heading', { level: 1 })}
          title="Heading 1"
        >
          H1
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          isActive={editor.isActive('heading', { level: 2 })}
          title="Heading 2"
        >
          H2
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          isActive={editor.isActive('heading', { level: 3 })}
          title="Heading 3"
        >
          H3
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setParagraph().run()}
          isActive={editor.isActive('paragraph')}
          title="Normal text"
        >
          ¶
        </ToolbarButton>

        <Divider />

        {/* Lists */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          isActive={editor.isActive('bulletList')}
          title="Bullet list"
        >
          •
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          isActive={editor.isActive('orderedList')}
          title="Numbered list"
        >
          1.
        </ToolbarButton>

        <Divider />

        {/* Text alignment */}
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          isActive={editor.isActive({ textAlign: 'left' })}
          title="Align left"
        >
          ≡
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          isActive={editor.isActive({ textAlign: 'center' })}
          title="Align center"
        >
          ≡
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          isActive={editor.isActive({ textAlign: 'right' })}
          title="Align right"
        >
          ≡
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          isActive={editor.isActive({ textAlign: 'justify' })}
          title="Justify"
        >
          ≡
        </ToolbarButton>

        <Divider />

        {/* Block elements */}
        <ToolbarButton
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          isActive={editor.isActive('blockquote')}
          title="Blockquote"
        >
          "
        </ToolbarButton>
        <ToolbarButton
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
          title="Horizontal rule"
        >
          —
        </ToolbarButton>

        {/* Spacer */}
        <div className="flex-1" />

        {/* Header/Footer settings */}
        <ToolbarButton
          onClick={() => setShowHeaderFooterModal(true)}
          title="Header & Footer settings"
        >
          H/F
        </ToolbarButton>

        <Divider />

        {/* Print button */}
        <ToolbarButton
          onClick={handlePrint}
          title="Print document (Ctrl+P)"
        >
          Print
        </ToolbarButton>

        {/* Export PDF button */}
        <ToolbarButton
          onClick={handleExportPDF}
          title="Export as PDF"
        >
          PDF
        </ToolbarButton>

        <Divider />

        {/* Page count indicator */}
        <div className="text-sm text-gray-500 px-3 py-1 bg-gray-50 rounded">
          {pageCount} {pageCount === 1 ? 'page' : 'pages'}
        </div>
      </div>

      {/* Header/Footer Modal */}
      <HeaderFooterModal
        isOpen={showHeaderFooterModal}
        onClose={() => setShowHeaderFooterModal(false)}
        headerConfig={getHeaderConfig()}
        footerConfig={getFooterConfig()}
        onSave={handleHeaderFooterSave}
      />
    </div>
  )
}
