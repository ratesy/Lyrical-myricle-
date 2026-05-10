import { useEffect } from "react";

/**
 * Prevent the browser from navigating to a dropped file when the user
 * misses our dropzone — but DON'T swallow drops that land on an element
 * marked with `data-lm-dropzone`.
 */
export function useBlockWindowFileDrops() {
  useEffect(() => {
    const inDropzone = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("[data-lm-dropzone]");
    const onOver = (e: DragEvent) => { if (!inDropzone(e.target)) e.preventDefault(); };
    const onDrop = (e: DragEvent) => { if (!inDropzone(e.target)) e.preventDefault(); };
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
  }, []);
}