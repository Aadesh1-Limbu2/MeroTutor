import React from 'react';
import { User, GraduationCap } from 'lucide-react';

export default function UserAvatar({ name = '', size = 'md', className = '', isTeacher = false }) {
  const getInitials = (str) => {
    if (!str) return isTeacher ? 'T' : 'U';
    const clean = str.replace(/^@/, '').trim();
    const parts = clean.split(/[._\s-]+/);
    if (parts.length >= 2 && parts[0] && parts[1]) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  };

  const initials = getInitials(name);

  // Gradient palettes based on name
  const palettes = [
    'from-blue-600 to-indigo-600 text-white',
    'from-emerald-600 to-teal-600 text-white',
    'from-violet-600 to-purple-600 text-white',
    'from-sky-500 to-blue-600 text-white',
    'from-amber-500 to-orange-600 text-white'
  ];

  const charCode = name ? name.charCodeAt(0) + (name.charCodeAt(1) || 0) : 0;
  const palette = palettes[charCode % palettes.length];

  const sizeClasses = {
    xs: 'w-7 h-7 text-[10px] rounded-lg',
    sm: 'w-8 h-8 text-xs rounded-xl',
    md: 'w-10 h-10 text-sm rounded-xl',
    lg: 'w-14 h-14 text-base rounded-2xl',
    xl: 'w-16 h-16 text-lg rounded-2xl',
    '2xl': 'w-20 h-20 text-xl rounded-3xl'
  };

  const selectedSize = sizeClasses[size] || sizeClasses.md;

  return (
    <div
      className={`inline-flex items-center justify-center font-bold tracking-tight bg-gradient-to-br ${palette} shadow-sm select-none ${selectedSize} ${className}`}
      aria-label={name || 'User avatar'}
    >
      {initials}
    </div>
  );
}
