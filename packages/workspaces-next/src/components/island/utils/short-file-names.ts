// Only the file name: full paths make the slim header pill heavy.
export const shortFileNames = (activity: string) => activity.replace(/(?:~|\/)[^\s]*\/([^\s/]+)/g, "$1");
