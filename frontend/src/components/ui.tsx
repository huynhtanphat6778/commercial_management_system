import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export function BrandLogo({ variant = 'header' }: { variant?: 'header' | 'auth' }) {
  return (
    <span className={`brand-logo brand-logo--${variant}`}>
      <svg className="brand-logo__hanger" viewBox="8 2 144 91" aria-hidden="true" focusable="false">
        <path d="M80 40 L80 28 C80 19 93 18 93 10 C93 4 86 2 82 5 C78 8 77 12 77 14" fill="none" stroke="#1F1B18" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M80 40 L16 76 C9 80 11 90 20 90 L140 90 C149 90 151 80 144 76 Z" fill="none" stroke="#1F1B18" strokeWidth="3" strokeLinejoin="round" />
        <path d="M62 62 Q80 72 98 62" fill="none" stroke="#7A5C3E" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <span className="brand-logo__wordmark">Lành</span>
    </span>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
  children,
  ...props
}: ButtonProps) {
  const sizeClass = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-10 px-4 text-xs tracking-wider uppercase font-medium',
    lg: 'h-12 px-6 text-sm tracking-widest uppercase font-medium',
  }[size];

  const variantClass = {
    primary:
      'bg-[#A4866B] text-white hover:bg-[#3D3935] active:scale-[0.99] border-transparent shadow-subtle',
    secondary:
      'bg-white text-[#292623] border-[#D8D3CC] hover:bg-[#E9DFD2] hover:border-[#A4866B] active:scale-[0.99]',
    outline:
      'bg-transparent text-[#3D3935] border-[#3D3935] hover:bg-[#3D3935] hover:text-white active:scale-[0.99]',
    quiet:
      'bg-transparent text-[#77716B] border-transparent hover:text-[#292623] hover:bg-[#E9DFD2]/60 active:scale-[0.99]',
    danger:
      'bg-[#8D3E34] text-white hover:bg-[#722F26] border-transparent active:scale-[0.99]',
  }[variant];

  return (
    <button
      className={`inline-flex items-center justify-center gap-2 border rounded transition-all duration-200 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none select-none font-sans ${sizeClass} ${variantClass} ${className}`}
      {...props}
    >
      {icon && <span className="inline-flex shrink-0 items-center justify-center">{icon}</span>}
      {children}
    </button>
  );
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({ label, hint, error, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  return (
    <label className="flex flex-col gap-1.5 text-left w-full" htmlFor={inputId}>
      <span className="text-xs font-medium text-[#292623] tracking-wide">{label}</span>
      <input
        id={inputId}
        className={`w-full h-10 px-3 bg-white border rounded text-xs text-[#292623] placeholder-[#77716B]/60 transition-colors focus:outline-none focus:ring-1 focus:ring-[#A4866B] focus:border-[#A4866B] ${
          error ? 'border-[#8D3E34]' : 'border-[#D8D3CC]'
        } ${className}`}
        {...props}
      />
      {hint && !error && <span className="text-[11px] text-[#77716B]">{hint}</span>}
      {error && <span className="text-[11px] text-[#8D3E34] font-medium">{error}</span>}
    </label>
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: Array<{ value: string; label: string }>;
}

export function Select({ label, options, id, className = '', ...props }: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  return (
    <label className="flex flex-col gap-1.5 text-left w-full" htmlFor={selectId}>
      <span className="text-xs font-medium text-[#292623] tracking-wide">{label}</span>
      <select
        id={selectId}
        className={`w-full h-10 px-3 bg-white border border-[#D8D3CC] rounded text-xs text-[#292623] transition-colors focus:outline-none focus:ring-1 focus:ring-[#A4866B] focus:border-[#A4866B] cursor-pointer ${className}`}
        {...props}
      >
        {options.map((option) => (
          <option value={option.value} key={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function Table({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="w-full overflow-x-auto rounded border border-[#D8D3CC] bg-white shadow-subtle">
      <table className="w-full text-left text-xs border-collapse" aria-label={label}>
        {children}
      </table>
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'positive' | 'warning' | 'negative' | 'accent';
}) {
  const toneClass = {
    neutral: 'bg-[#E9DFD2] text-[#3D3935] border-[#D8D3CC]',
    positive: 'bg-[#E4ECE1] text-[#3A6034] border-[#BED4B4]',
    warning: 'bg-[#F6EEDB] text-[#8B6B23] border-[#E8D4A8]',
    negative: 'bg-[#F6E6E4] text-[#8D3E34] border-[#E5BCB8]',
    accent: 'bg-[#C8B29B]/30 text-[#3D3935] border-[#C8B29B]',
  }[tone];

  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium border tracking-wide uppercase ${toneClass}`}
    >
      {children}
    </span>
  );
}

export function Modal({
  open,
  title,
  children,
  onClose,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  maxWidth?: string;
}) {
  const dialogRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#3D3935]/40 backdrop-blur-sm animate-fade-in"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className={`w-full ${maxWidth} bg-white rounded-lg shadow-modal border border-[#D8D3CC] max-h-[90vh] flex flex-col overflow-hidden outline-none animate-scale-up`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D8D3CC] bg-[#F7F5F0]">
          <h2 id="modal-title" className="text-base font-semibold text-[#292623] tracking-wide">
            {title}
          </h2>
          <button
            className="p-1 text-[#77716B] hover:text-[#292623] hover:bg-[#E9DFD2] rounded transition-colors"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </section>
    </div>
  );
}

export function Drawer({
  open,
  title,
  children,
  onClose,
  position = 'right',
  maxWidth = 'max-w-md',
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  onClose: () => void;
  position?: 'left' | 'right';
  maxWidth?: string;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    drawerRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 bg-[#3D3935]/40 backdrop-blur-sm transition-opacity"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        ref={drawerRef}
        className={`fixed top-0 bottom-0 ${
          position === 'right' ? 'right-0' : 'left-0'
        } w-full ${maxWidth} bg-[#F7F5F0] shadow-modal border-${
          position === 'right' ? 'l' : 'r'
        } border-[#D8D3CC] flex flex-col z-50 outline-none transform transition-transform duration-300 ease-out`}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#D8D3CC] bg-white">
          <h2 className="text-sm font-semibold tracking-wider uppercase text-[#292623]">{title}</h2>
          <button
            className="p-1.5 text-[#77716B] hover:text-[#292623] hover:bg-[#E9DFD2] rounded transition-colors"
            aria-label="Đóng drawer"
            onClick={onClose}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-6">{children}</div>
      </section>
    </div>
  );
}

export function Toast({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div
      className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-[#3D3935] text-white text-xs rounded-md shadow-lg border border-[#A4866B]/30 tracking-wide animate-slide-up"
      role="status"
      aria-live="polite"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#C8B29B]" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingState({ label = 'Đang tải dữ liệu' }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3 text-xs text-[#77716B]" role="status">
      <div className="w-6 h-6 border-2 border-[#D8D3CC] border-t-[#A4866B] rounded-full animate-spin" />
      <span>{label}…</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      className="flex flex-col items-center justify-center p-8 bg-white border border-[#E5BCB8] rounded-md gap-3 text-center my-6 max-w-md mx-auto"
      role="alert"
    >
      <div className="w-8 h-8 rounded-full bg-[#F6E6E4] text-[#8D3E34] flex items-center justify-center text-sm font-bold">
        !
      </div>
      <strong className="text-xs text-[#8D3E34] uppercase tracking-wider">Không tải được dữ liệu</strong>
      <p className="text-xs text-[#77716B] leading-relaxed">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function ScreenHeading({
  eyebrow,
  title,
  subtitle,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const desc = description ?? subtitle;
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-6 border-b border-[#D8D3CC]">
      <div>
        {eyebrow && (
          <p className="text-[11px] uppercase tracking-widest text-[#A4866B] font-semibold mb-1">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-light text-[#292623]">{title}</h1>
        {desc && <p className="text-xs text-[#77716B] mt-1">{desc}</p>}
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-10 bg-white border border-[#D8D3CC] rounded-md gap-3 text-center my-6 max-w-md mx-auto">
      <strong className="text-sm font-medium text-[#292623]">{title}</strong>
      <p className="text-xs text-[#77716B] leading-relaxed">{message}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
