export const MAX_PDF_BYTES = 10 * 1024 * 1024;

export const PROCESSING_STAGES = [
  { key: 'uploading', label: 'Uploading PDF securely', sub: 'Encrypting in transit' },
  { key: 'reading_pages', label: 'Reading pages', sub: 'Extracting text & tables' },
  { key: 'finding_transactions', label: 'Finding transactions', sub: 'Matching dates, Dr/Cr & balances' },
  { key: 'categorising', label: 'Categorising merchants', sub: 'Tagging UPI, bills & subscriptions' },
  { key: 'building_summary', label: 'Building your summary', sub: 'Calculating monthly insights' },
];

export const PLAYFUL_STATUS_LINES = [
  'Teaching Nemo the difference between Swiggy and rent...',
  'Spotting sneaking subscriptions hiding in plain sight...',
  'Converting lakh commas and UPI codes into clarity...',
  'Checking if your payday matches your plan...',
  'Almost done — lining up your cashflow snapshot...',
];

export const STATEMENT_ERRORS = {
  NOT_A_PDF: {
    code: 'NOT_A_PDF',
    badge: 'Wrong file type',
    title: 'That file does not look like a PDF',
    message:
      'Nemo can only read PDF bank statements right now. Try downloading the PDF export from your bank app or net banking.',
  },
  FILE_TOO_LARGE: {
    code: 'FILE_TOO_LARGE',
    badge: 'Over 10 MB',
    title: 'Whoa, that statement is a bit too big',
    message:
      'Please choose a PDF under 10 MB. Uploading just the last 1–3 months keeps things super fast.',
  },
  PASSWORD_REQUIRED: {
    code: 'PASSWORD_REQUIRED',
    badge: 'Locked PDF',
    title: 'This statement is password protected',
    message:
      'Many Indian banks lock PDFs with your customer ID or date of birth (DDMMYYYY). Enter the password below to unlock it for Nemo.',
  },
  SCANNED_UNREADABLE: {
    code: 'SCANNED_UNREADABLE',
    badge: 'Scanned image',
    title: 'Nemo could not read the text on these pages',
    message:
      'This PDF looks like a scanned photo without selectable text. Download the digital e-statement from your bank, or enter totals manually.',
  },
  NO_TRANSACTIONS_FOUND: {
    code: 'NO_TRANSACTIONS_FOUND',
    badge: 'Empty statement',
    title: 'No transactions turned up on those pages',
    message:
      'Nemo checked every page but could not spot transaction rows with dates and amounts. Make sure it is a full account statement.',
  },
  AI_UNAVAILABLE: {
    code: 'AI_UNAVAILABLE',
    badge: 'AI taking a breather',
    title: 'Nemo AI extraction is temporarily unavailable',
    message:
      'Our AI parser is having a brief hiccup. You can retry with another file in a moment or enter your monthly details manually.',
  },
};

export function getStatementErrorCopy(code, fallbackMessage) {
  if (code && STATEMENT_ERRORS[code]) {
    return STATEMENT_ERRORS[code];
  }
  return {
    code: code || 'EXTRACTION_FAILED',
    badge: 'Could not read file',
    title: 'Nemo hit a snag reading that statement',
    message: fallbackMessage || 'Please try another bank statement PDF or enter details manually.',
  };
}

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (!num) return 'Unknown size';
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}
