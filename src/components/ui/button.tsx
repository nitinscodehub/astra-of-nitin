import * as React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'default' | 'lg' | 'icon';
}

const base =
  'inline-flex items-center justify-center rounded text-sm font-medium transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#0a0a0c] disabled:opacity-50 disabled:pointer-events-none';

const variants = {
  primary: 'bg-[#00f2ff] text-[#0a0a0c] hover:bg-[#33f6ff] focus:ring-[#00f2ff]',
  secondary:
    'border border-[#2a2a33] bg-transparent text-[#e6e6ea] hover:bg-[#1a1a20] focus:ring-[#2a2a33]',
  ghost:
    'bg-transparent text-[#8a8a96] hover:bg-[#1a1a20] hover:text-[#e6e6ea] focus:ring-[#2a2a33]',
  danger:
    'border border-[#ff4d4d]/30 bg-transparent text-[#ff4d4d] hover:bg-[#ff4d4d]/10 focus:ring-[#ff4d4d]',
};

const sizes = {
  sm: 'px-3 py-1.5 text-xs',
  default: 'px-4 py-2',
  lg: 'px-6 py-3 text-base',
  icon: 'px-0 w-10 h-10',
};

export function Button({
  className,
  variant = 'primary',
  size = 'default',
  ...props
}: ButtonProps) {
  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className ?? ''}`}
      {...props}
    />
  );
}
