import { readFileAsDataUrl } from "@/utils/read-file-as-data-url";

export const pickImageFile = () =>
  new Promise<string | null>((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      void readFileAsDataUrl(file).then(resolve, () => resolve(null));
    };
    input.click();
  });
