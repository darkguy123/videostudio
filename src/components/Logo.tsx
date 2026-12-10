import { Link } from 'react-router-dom';

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2 font-bold text-white">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#6366f1" />
        <path d="M16 6l9 5-9 5-9-5z" fill="#c7d2fe" />
        <path d="M7 11v10l9 5V16z" fill="#4338ca" />
        <path d="M25 11v10l-9 5V16z" fill="#818cf8" />
      </svg>
      <span>Cartoon Explainer Studio</span>
    </Link>
  );
}
