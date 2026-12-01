import neostandard from 'neostandard'

import { codeQuality } from './eslint-rules/code-quality.js'

export default [
  ...neostandard({
    env: ['node', 'vitest'],
    ignores: [...neostandard.resolveIgnoresFromGitignore()],
    noJsx: true,
    noStyle: true
  }),
  {
    files: ['**/*.{js,cjs,mjs}'],
    plugins: { 'code-quality': codeQuality },
    rules: {
      'code-quality/no-tracking-references': 'error',
      'code-quality/no-silent-catch': 'error',
      'code-quality/no-message-only-error-log': 'error'
    }
  }
]
