# Tiptap Document Editor with Real-Time Pagination

A production-ready Tiptap-based document editor that displays content as distinct pages with real-time pagination, similar to Google Docs or Microsoft Word.



---

## Live Demo

🔗 **[Live Demo](https://your-vercel-url.vercel.app)** *(Update after deployment)*

---

## Features

### Core Features
- **Real-time Pagination** - Pages appear and update dynamically as you type
- **US Letter Format** - 8.5" × 11" pages with 1" margins (standard for USCIS submissions)
- **Print-Ready Output** - What you see is exactly what you print (WYSIWYG)
- **Visual Page Breaks** - Clear separation between pages with page numbers

### Rich Text Formatting
- **Text Styles** - Bold, Italic, Underline, Strikethrough
- **Headings** - H1, H2, H3 with distinct sizing
- **Lists** - Bullet lists and Numbered lists
- **Alignment** - Left, Center, Right, Justify
- **Block Elements** - Blockquotes, Horizontal rules

### Advanced Features
- **Page Numbers** - Automatic CSS counter-based page numbering
- **Header & Footer Support** - Configurable headers/footers with custom text
- **Dynamic Variables** - Use `{page}`, `{pages}`, `{date}` in headers/footers
- **Print & PDF Export** - One-click print and PDF export functionality
- **Undo/Redo** - Full history support

---

## Quick Start

```bash
# Clone the repository
git clone https://github.com/your-username/tiptap-pagination-editor.git

# Navigate to project directory
cd tiptap-pagination-editor

# Install dependencies
npm install

# Run development server
npm run dev

# Open http://localhost:3000
```

### Build for Production

```bash
# Create production build
npm run build

# Start production server
npm start
```

---

## Tech Stack

| Technology | Version | Purpose |
|------------|---------|---------|
| Next.js | 14.2.21 | React framework (App Router) |
| Tiptap | 2.11.5 | Rich text editor (ProseMirror-based) |
| Tailwind CSS | 3.4.17 | Utility-first CSS framework |
| TypeScript | 5.7.2 | Type safety |

---

## Approach to Calculating Page Breaks

### The Challenge

Pagination in rich text editors is notoriously difficult because:
1. Content height is dynamic and unpredictable
2. Selection and cursor must work seamlessly across page boundaries
3. Content reflow happens on every edit
4. Print output must match screen display exactly

### Research Summary

Before implementation, I evaluated multiple approaches:

| Approach | Verdict |
|----------|---------|
| Margin injection on content elements | Breaks measurement loops, causes cascading errors |
| Multiple editor instances per page | Selection breaks across pages, complex state sync |
| CSS Paged Media | Print-only, doesn't show in editor view |
| Schema-based page nodes | Complex, performance degrades with large docs |
| **Decoration widgets with CSS floats** | **Chosen - clean, performant, matches print** |

### Chosen Approach: ProseMirror Decorations with CSS Float Layout

**Key Insight**: Use ProseMirror's decoration system to inject "page markers" at document position 0. These markers use CSS `float: left` with `clear: both` to create vertical anchors that push content into page-sized regions.

```
┌─────────────────────────────────────────────────────────┐
│  ProseMirror Editor DOM                                  │
│  ┌─────────────────────────────────────────────────────┐│
│  │ [Decoration Widget at pos 0]                        ││
│  │   ├── Page Break 1 (float, margin-top: 960px)      ││
│  │   │     └── Footer | Gap | Header                  ││
│  │   ├── Page Break 2 (float, margin-top: 864px)      ││
│  │   │     └── Footer | Gap | Header                  ││
│  │   └── ...                                          ││
│  │                                                     ││
│  │ <p>Actual content flows after floated elements</p>  ││
│  │ <p>More content...</p>                              ││
│  └─────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────┘
```

### How It Works

#### 1. Page Count Calculation
```typescript
function calculatePageCount(view: EditorView, options: PaginationOptions): number {
  const contentHeight = options.pageHeight - options.marginTop - options.marginBottom

  // If pagination exists, measure overflow from last page break
  if (paginationExists) {
    const overflow = lastContentRect.bottom - lastPageBreakRect.bottom
    if (overflow > 0) {
      return currentPageCount + Math.ceil(overflow / contentHeight)
    }
  }

  // Initial: simple division
  return Math.ceil(editorDom.scrollHeight / contentHeight)
}
```

#### 2. Decoration Widget Creation
```typescript
const pageWidget = Decoration.widget(
  0,  // Position 0 = before all content
  (view) => {
    const pageCount = calculatePageCount(view, options)
    const container = document.createElement('div')

    for (let i = 0; i < pageCount; i++) {
      container.appendChild(createPageBreak(options, i === 0, i + 1))
    }

    return container
  },
  { side: -1 }  // Render before content at same position
)
```

#### 3. CSS Counter for Page Numbers
```css
.with-pagination {
  counter-reset: page-counter 1;
}
.with-pagination .page-break {
  counter-increment: page-counter;
}
.with-pagination .page-number::before {
  content: counter(page-counter);
}
```

### Why This Approach?

| Aspect | Our Approach (Decorations + Floats) | Alternative (Margin Injection) |
|--------|-------------------------------------|--------------------------------|
| Performance | O(1) page count calculation | O(n) - remeasure all elements |
| Selection | Native, works seamlessly | Can break across boundaries |
| Cursor | Just works | May appear in gaps |
| Coordinate System | Single, consistent | Shifts after each injection |
| Content Modification | None - decorations only | Modifies actual elements |

### Page Dimensions

```typescript
// US Letter at 96 DPI (standard screen resolution)
const PAGE = {
  WIDTH_PX: 816,           // 8.5 inches
  HEIGHT_PX: 1056,         // 11 inches
  MARGIN_PX: 96,           // 1 inch
  CONTENT_WIDTH_PX: 624,   // 6.5 inches
  CONTENT_HEIGHT_PX: 864,  // 9 inches
  GAP_PX: 40,              // Visual gap between pages
}
```

---

## Header & Footer Support

The editor supports configurable headers and footers on each page.

### Configuration Options

```typescript
interface HeaderFooterConfig {
  left?: string           // Text for left section
  center?: string         // Text for center section
  right?: string          // Text for right section
  showPageNumber?: boolean // Whether to show page number
  pageNumberPosition?: 'left' | 'center' | 'right'
}
```

### Variable Placeholders

You can use the following placeholders in header/footer text:
- `{page}` - Current page number
- `{pages}` - Total number of pages
- `{date}` - Today's date

### Example Usage

```typescript
// Via the H/F button in toolbar, or programmatically:
editor.commands.setHeaderConfig({
  left: 'My Document',
  right: '{date}',
  showPageNumber: false,
})

editor.commands.setFooterConfig({
  center: 'Page {page} of {pages}',
  showPageNumber: true,
  pageNumberPosition: 'center',
})
```

---

## Print & PDF Export

### Print Document

Click the **Print** button in the toolbar or press `Ctrl+P` to print the document. The print output matches the screen display with:

- US Letter page size
- 1-inch margins
- Headers and footers on each page
- Automatic page breaks

### Export to PDF

Click the **PDF** button to export the document as a PDF:
1. A new window opens with the print dialog
2. Select "Save as PDF" as the destination
3. Click Save to download the PDF file

*Note: PDF export uses the browser's built-in print-to-PDF functionality for maximum compatibility.*

---

## Limitations

### Current Limitations

| Limitation | Description | Impact |
|------------|-------------|--------|
| **No Table Support** | Tables are not currently supported. The Tiptap Table extension is not integrated. | Users cannot insert or format tables. |
| **No Forced Page Breaks** | Cannot insert manual page breaks. Content splits only at calculated positions. | Users cannot control exact page break locations. |
| **Block-Level Splitting Only** | Content breaks between blocks (paragraphs, headings, list items), not mid-paragraph. | Long paragraphs may overflow page boundaries visually before breaking. |
| **No Widow/Orphan Control** | Text splits at exact pixel positions, not at optimal reading points. | Single lines may appear at top/bottom of pages. |
| **No Image Support** | Images cannot be inserted into the document. | Documents are text-only. |
| **No Collaborative Editing** | Single-user editing only. No real-time collaboration. | Cannot edit simultaneously with others. |
| **Browser Print-to-PDF** | PDF export relies on browser's print dialog. No direct PDF generation. | User experience varies by browser. |

### Why These Trade-offs Are Acceptable

- The core requirement (visual pagination matching print) is fully satisfied
- These limitations are common in similar editors (Google Docs had similar constraints initially)
- Each limitation has a clear path to improvement
- For legal documents (cover letters, petitions), these edge cases are rare

---

## What I Would Improve With More Time

### High Priority
1. **Table Support** - Add `@tiptap/extension-table` with proper page break handling
2. **Forced Page Breaks** - Allow users to insert manual page breaks via toolbar button
3. **Image Support** - Add image insertion with automatic page break avoidance

### Medium Priority
4. **Widow/Orphan Control** - Analyze text nodes and adjust breaks to prevent single lines
5. **Mid-Paragraph Splitting** - Split long paragraphs at line boundaries for cleaner breaks
6. **Direct PDF Generation** - Use a library like jsPDF for better PDF export

### Nice to Have
7. **Collaborative Editing** - Integrate with Yjs for real-time collaboration
8. **Template System** - Predefined templates for common USCIS document types
9. **Auto-save** - Persist content to localStorage or backend
10. **Keyboard Shortcuts** - Full keyboard navigation support

---

## Project Structure

```
src/
├── app/
│   ├── page.tsx              # Main page
│   ├── layout.tsx            # Root layout with metadata
│   └── globals.css           # Global + pagination + print styles
├── components/
│   ├── PaginatedEditor.tsx   # Main editor component
│   ├── Toolbar.tsx           # Formatting toolbar with print/export
│   ├── HeaderFooterModal.tsx # Header/footer configuration modal
│   └── PageRenderer.tsx      # Page container renderer
├── extensions/
│   └── Pagination.ts         # Custom Tiptap extension (core logic)
├── hooks/
│   └── usePagination.ts      # Pagination state hooks
└── lib/
    ├── constants.ts          # Page dimensions (US Letter @ 96 DPI)
    ├── content-measurer.ts   # Content height measurement utilities
    ├── paged-document.ts     # Page assignment logic
    ├── pagination-utils.ts   # Pagination helper functions
    └── split-strategies.ts   # Content splitting strategies
```

### Key Files

| File | Purpose |
|------|---------|
| `src/extensions/Pagination.ts` | Core pagination logic - page count calculation, decorations, CSS injection |
| `src/components/PaginatedEditor.tsx` | React component wrapping Tiptap with pagination extension |
| `src/components/Toolbar.tsx` | Formatting toolbar with all editing controls |
| `src/lib/constants.ts` | US Letter page dimensions at 96 DPI |

---

## Testing Checklist

- [x] Type content and verify pages appear dynamically
- [x] Test all formatting options (bold, italic, headings, lists)
- [x] Paste large content and verify pagination updates
- [x] Edit mid-document and verify reflow
- [x] Print to PDF and compare with editor view
- [x] Test on different screen sizes
- [x] Verify page numbers increment correctly
- [x] Delete content and verify pages reduce
- [x] Configure headers and footers
- [x] Test variable substitution ({page}, {pages}, {date})

---

## How AI Was Used

As per the assignment guidelines, I used AI tools throughout development:

1. **Initial Research** - Analyzed different pagination approaches and their trade-offs
2. **Code Review** - Identified bugs (found the `contentHeight : contentHeight` ternary bug!)
3. **Debugging** - Diagnosed issues like `position: absolute` breaking float layout
4. **Documentation** - Structured this README and articulated technical decisions

**Key Learning**: AI is excellent for identifying patterns and bugs, but understanding WHY something works requires reading the actual code and documentation.

---

## References

- [Tiptap Documentation](https://tiptap.dev/docs)
- [ProseMirror Guide](https://prosemirror.net/docs/guide/)
- [ProseMirror Decorations](https://prosemirror.net/docs/ref/#view.Decorations)
- [CSS Floats - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/float)
- [CSS Counters - MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_counter_styles/Using_CSS_counters)

---

## Author

Built by **Sakshi Mittal** for OpenSphere Full-Stack Intern Assignment

---

## License

MIT
