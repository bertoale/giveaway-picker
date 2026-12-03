"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface NativeDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidthClass?: string;
}

export function NativeDialog({
  open,
  onClose,
  title,
  children,
  maxWidthClass = "max-w-lg",
}: NativeDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || typeof HTMLDialogElement === "undefined") return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    let pressedOutside = false;
    const onPointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener("pointerdown", onPointerDown);
    dialog.addEventListener("pointerup", onPointerUp);
    return () => {
      dialog.removeEventListener("pointerdown", onPointerDown);
      dialog.removeEventListener("pointerup", onPointerUp);
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
      onClose={() => {
        if (dialogRef.current) {
          dialogRef.current.returnValue = "";
        }
        onClose();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidthClass} overflow-hidden rounded-2xl border border-[#0C356A]/15 bg-white p-0 text-[#0C356A] shadow-[0_24px_48px_rgba(12,53,106,0.22)]`}
    >
      <div className="flex items-center justify-between border-b-2 border-[#FFC436] bg-[#0C356A] px-5 py-4">
        <h1 id={titleId} className="text-base font-bold tracking-tight text-white">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Tutup dialog"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#FFF0CE] transition-colors hover:bg-white/15 hover:text-white active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC436]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="bg-[#FFFBF2] px-5 py-5">{children}</div>
    </dialog>
  );
}
