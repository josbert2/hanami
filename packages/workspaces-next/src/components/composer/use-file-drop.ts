import { useEffect, useRef, useState } from "react";
import { addComposerFiles } from "./add-files";
import { DROPZONE_HIDE_MS } from "./composer-constants";
import { composerActions } from "./composer-store";
import { dropSources, hasDraggedFiles } from "./utils/drop-sources";
import { focusPrompt } from "./utils/prompt-element";

interface DragEventLike {
  dataTransfer: DataTransfer | null;
  preventDefault: () => void;
}

// Dragging files over the drop target shows one dropzone; a depth counter keeps it from flickering over children.
export const useComposerDropTarget = () => {
  const depthRef = useRef(0);
  const [isShown, setIsShown] = useState(false);
  const [isOn, setIsOn] = useState(false);

  const close = () => {
    depthRef.current = 0;
    setIsOn(false);
    window.setTimeout(() => {
      if (!depthRef.current) setIsShown(false);
    }, DROPZONE_HIDE_MS);
  };

  // A file dropped just outside the target must not make the browser navigate away to it.
  useEffect(() => {
    const onWindowDragOver = (event: DragEvent) => {
      if (hasDraggedFiles(event)) event.preventDefault();
    };
    const onWindowDrop = (event: DragEvent) => {
      if (hasDraggedFiles(event)) event.preventDefault();
      depthRef.current = 0;
      setIsOn(false);
      setIsShown(false);
    };
    window.addEventListener("dragover", onWindowDragOver);
    window.addEventListener("drop", onWindowDrop);
    return () => {
      window.removeEventListener("dragover", onWindowDragOver);
      window.removeEventListener("drop", onWindowDrop);
    };
  }, []);

  const dropHandlers = {
    onDragEnter: (event: DragEventLike) => {
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      depthRef.current += 1;
      if (depthRef.current !== 1) return;
      setIsShown(true);
      requestAnimationFrame(() => setIsOn(true));
    },
    onDragOver: (event: DragEventLike) => {
      if (!hasDraggedFiles(event) || !event.dataTransfer) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    },
    onDragLeave: (event: DragEventLike) => {
      if (!hasDraggedFiles(event)) return;
      depthRef.current = Math.max(0, depthRef.current - 1);
      if (!depthRef.current) close();
    },
    onDrop: (event: DragEventLike) => {
      if (!hasDraggedFiles(event) || !event.dataTransfer) return;
      event.preventDefault();
      close();
      const { files, sources, links } = dropSources(event.dataTransfer);
      if (files.length) addComposerFiles(files, sources);
      else if (links.length) {
        const { text, setText } = composerActions();
        setText(`${text.trimEnd()}${text.trim() ? "\n" : ""}${links.join("\n")}`);
      }
      focusPrompt();
    },
  };

  return { isShown, isOn, dropHandlers };
};
