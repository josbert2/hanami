import { createAnnotation } from "./agentation-server";
import { playEventSound } from "./agentation-sounds";
import { captureElement } from "./capture-element";
import { describeElement } from "./describe-element";
import {
  BEFORE_CAPTURE_ATTRIBUTE,
  EDITOR_ORIGIN,
  ORIGIN_ATTRIBUTE,
  PAGE_EDITS_ATTRIBUTE,
} from "./enrich-annotation";
import { formatEditsAsChangeList, getElementContext } from "./format-style-edits";
import { getStyleEdits } from "./style-edits";

const DEFAULT_EDITOR_COMMENT = "Aplica en el código los cambios que hice en el editor visual";

export const sendEditorChanges = async (element: Element, destination: string, comment: string) => {
  const designCapture = await captureElement(element);
  await createAnnotation({
    comment: comment.trim() || DEFAULT_EDITOR_COMMENT,
    element: describeElement(element),
    elementPath: getElementContext(element).selector,
    attributes: {
      destino: destination,
      enviadoEn: new Date().toISOString(),
      [ORIGIN_ATTRIBUTE]: EDITOR_ORIGIN,
      [PAGE_EDITS_ATTRIBUTE]: formatEditsAsChangeList(getStyleEdits()),
      ...(designCapture && { [BEFORE_CAPTURE_ATTRIBUTE]: designCapture }),
    },
  });
  playEventSound("sent");
};
