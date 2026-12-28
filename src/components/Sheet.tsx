import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

/** Бүйірден (телефонда астынан) шығатын терезе. Фокус пен Esc-ті <dialog> өзі басқарады. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => event.target === ref.current && onClose()}
      data-lenis-prevent
      className="sheet fixed m-0 max-h-none max-w-none overflow-y-auto overscroll-contain border-gold/25 bg-graphite text-milk outline-none max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:max-h-[88dvh] max-md:w-full max-md:rounded-t-3xl max-md:border-t md:inset-y-0 md:right-0 md:left-auto md:h-dvh md:w-[27rem] md:border-l"
    >
      <div className="flex min-h-full flex-col p-6 md:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-3xl">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Жабу" className="icon-btn -mr-2"><X className="size-5" aria-hidden /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  )
}
