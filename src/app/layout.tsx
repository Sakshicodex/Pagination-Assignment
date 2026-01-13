import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'

const inter = Inter({ subsets: ['latin'] })

export const metadata: Metadata = {
  title: 'Document Editor with Pagination | Tiptap',
  description: 'A Tiptap-based document editor with real-time pagination for legal documents. Built for OpenSphere.',
  keywords: ['tiptap', 'editor', 'pagination', 'document', 'legal', 'WYSIWYG'],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  )
}
