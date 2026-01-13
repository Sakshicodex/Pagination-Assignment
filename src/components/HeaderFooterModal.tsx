'use client'

import { useState, useEffect } from 'react'
import type { HeaderFooterConfig } from '@/extensions/Pagination'

interface HeaderFooterModalProps {
  isOpen: boolean
  onClose: () => void
  headerConfig: HeaderFooterConfig | undefined
  footerConfig: HeaderFooterConfig | undefined
  onSave: (header: HeaderFooterConfig | undefined, footer: HeaderFooterConfig | undefined) => void
}

export function HeaderFooterModal({
  isOpen,
  onClose,
  headerConfig,
  footerConfig,
  onSave,
}: HeaderFooterModalProps) {
  const [header, setHeader] = useState<HeaderFooterConfig>({
    left: '',
    center: '',
    right: '',
    showPageNumber: false,
    pageNumberPosition: 'center',
  })

  const [footer, setFooter] = useState<HeaderFooterConfig>({
    left: '',
    center: '',
    right: '',
    showPageNumber: true,
    pageNumberPosition: 'center',
  })

  const [enableHeader, setEnableHeader] = useState(false)
  const [enableFooter, setEnableFooter] = useState(true)

  useEffect(() => {
    if (headerConfig) {
      setHeader(headerConfig)
      setEnableHeader(true)
    } else {
      setEnableHeader(false)
    }

    if (footerConfig) {
      setFooter(footerConfig)
      setEnableFooter(true)
    } else {
      setEnableFooter(false)
    }
  }, [headerConfig, footerConfig, isOpen])

  if (!isOpen) return null

  const handleSave = () => {
    onSave(
      enableHeader ? header : undefined,
      enableFooter ? footer : undefined
    )
    onClose()
  }

  const Section = ({
    title,
    enabled,
    onEnableChange,
    config,
    onChange,
  }: {
    title: string
    enabled: boolean
    onEnableChange: (enabled: boolean) => void
    config: HeaderFooterConfig
    onChange: (config: HeaderFooterConfig) => void
  }) => (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-3">
        <input
          type="checkbox"
          id={`enable-${title}`}
          checked={enabled}
          onChange={(e) => onEnableChange(e.target.checked)}
          className="w-4 h-4 rounded border-gray-300"
        />
        <label htmlFor={`enable-${title}`} className="font-medium text-gray-700">
          Enable {title}
        </label>
      </div>

      {enabled && (
        <div className="pl-6 space-y-3">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-500 mb-1">Left</label>
              <input
                type="text"
                value={config.left || ''}
                onChange={(e) => onChange({ ...config, left: e.target.value })}
                placeholder="Left text"
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Center</label>
              <input
                type="text"
                value={config.center || ''}
                onChange={(e) => onChange({ ...config, center: e.target.value })}
                placeholder="Center text"
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-500 mb-1">Right</label>
              <input
                type="text"
                value={config.right || ''}
                onChange={(e) => onChange({ ...config, right: e.target.value })}
                placeholder="Right text"
                className="w-full px-2 py-1.5 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.showPageNumber || false}
                onChange={(e) => onChange({ ...config, showPageNumber: e.target.checked })}
                className="w-4 h-4 rounded border-gray-300"
              />
              <span className="text-sm text-gray-600">Show page number</span>
            </label>

            {config.showPageNumber && (
              <select
                value={config.pageNumberPosition || 'center'}
                onChange={(e) => onChange({ ...config, pageNumberPosition: e.target.value as 'left' | 'center' | 'right' })}
                className="text-sm border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            )}
          </div>

          <p className="text-xs text-gray-400">
            Use {'{page}'} for current page, {'{pages}'} for total pages, {'{date}'} for today's date
          </p>
        </div>
      )}
    </div>
  )

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-xl w-full max-w-lg mx-4 p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Header & Footer Settings
        </h2>

        <Section
          title="Header"
          enabled={enableHeader}
          onEnableChange={setEnableHeader}
          config={header}
          onChange={setHeader}
        />

        <Section
          title="Footer"
          enabled={enableFooter}
          onEnableChange={setEnableFooter}
          config={footer}
          onChange={setFooter}
        />

        <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
          >
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}
