"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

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
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="ck-overlay" />
        <Dialog.Content className={`ck-drawer ck-drawer-${kind}`} {...(description ? {} : { "aria-describedby": undefined })}>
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
