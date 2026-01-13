import { PaginatedEditor } from '@/components/PaginatedEditor'

/**
 * Main page - renders the paginated document editor
 *
 * This is a full-page editor experience similar to Google Docs or Microsoft Word,
 * featuring:
 * - Real-time pagination as you type
 * - US Letter size pages (8.5" × 11") with 1" margins
 * - Visual page breaks that update dynamically
 * - Print-ready output
 */
export default function Home() {
  return (
    <main>
      <PaginatedEditor />
    </main>
  )
}
