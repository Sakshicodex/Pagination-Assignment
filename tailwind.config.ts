import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      width: {
        'page': '816px',        // 8.5 inches at 96 DPI
        'content': '624px',     // 6.5 inches at 96 DPI
      },
      height: {
        'page': '1056px',       // 11 inches at 96 DPI
        'content': '864px',     // 9 inches at 96 DPI
      },
      padding: {
        'margin': '96px',       // 1 inch at 96 DPI
      },
      spacing: {
        'page-gap': '40px',     // Gap between pages
      },
    },
  },
  plugins: [],
}

export default config
