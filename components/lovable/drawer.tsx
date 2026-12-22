"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef, type ReactNode } from "react";

/**
 * A panel over the page: a bottom sheet on phones, a side drawer ("side") or a centred box ("dialog") on
 * wider screens. It renders into `container`, so in phone view it stays inside the phone frame.
 */
export function Drawer({
  open,
  onOpenChange,
  title,
  description,
  kind = "side",
  container,
  footer,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  kind?: "side" | "dialog";
  container?: HTMLElement | null;
  footer?: ReactNode;
  children: ReactNode;
}) {
  // On close, focus returns to the button that opened the drawer, or to the page's main region if that
  // button has gone, instead of being lost at the top of the document.
  const opener = useRef<HTMLElement | null>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="ck-overlay" />
        <Dialog.Content
          className={`ck-drawer ck-drawer-${kind}`}
          {...(description ? {} : { "aria-describedby": undefined })}
          onOpenAutoFocus={(event) => {
            // Focus the panel itself rather than searching it for the first button: same for screen readers
            // and keyboards (Tab goes to the first button next), and much cheaper on slow phones.
            opener.current = document.activeElement as HTMLElement | null;
            event.preventDefault();
            (event.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            // Radix would focus a Dialog.Trigger, and these drawers have none, so focus goes back by hand.
            event.preventDefault();
            const back = opener.current;
            if (back?.isConnected && back.offsetParent !== null) back.focus({ preventScroll: true });
            else document.getElementById("main")?.focus({ preventScroll: true });
          }}
        >
          <span className="ck-drawer-grip" aria-hidden />
          <header className="ck-drawer-head">
            <div className="ck-drawer-titles">
              <Dialog.Title className="ck-drawer-title">{title}</Dialog.Title>
              {description && <Dialog.Description className="ck-drawer-desc">{description}</Dialog.Description>}
            </div>
            <Dialog.Close className="ck-icon-btn" aria-label="Close">
              <X size={20} aria-hidden />
            </Dialog.Close>
          </header>
          <div className="ck-drawer-body">{children}</div>
          {footer && <footer className="ck-drawer-foot">{footer}</footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
