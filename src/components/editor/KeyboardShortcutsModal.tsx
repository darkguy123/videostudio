import { Keyboard, X } from 'lucide-react';

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: 'Ctrl / Cmd + S', action: 'Save project to cloud & local snapshot' },
  { keys: 'Ctrl / Cmd + Z', action: 'Undo last edit' },
  { keys: 'Ctrl / Cmd + Shift + Z', action: 'Redo edit' },
  { keys: 'Space', action: 'Play / Pause timeline' },
  { keys: 'W / E / R', action: 'Move / Rotate / Scale gizmo' },
  { keys: 'G', action: 'Toggle viewport grid' },
  { keys: 'P', action: 'Toggle full-screen preview' },
  { keys: 'Delete / Backspace', action: 'Delete selected object' },
  { keys: 'Escape', action: 'Deselect object, exit preview, or close modal' },
  { keys: '?', action: 'Show this keyboard shortcuts reference' },
];

export function KeyboardShortcutsModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="card w-full max-w-md space-y-4 p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Keyboard size={18} className="text-accent-soft" />
            <h2 className="text-base font-semibold text-white">Keyboard Shortcuts</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-white" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <ul className="divide-y divide-white/10 text-xs">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="flex items-center justify-between gap-3 py-2">
              <span className="text-slate-300">{item.action}</span>
              <kbd className="shrink-0 rounded border border-white/15 bg-navy-900 px-2 py-0.5 font-mono text-[11px] text-accent-soft">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
