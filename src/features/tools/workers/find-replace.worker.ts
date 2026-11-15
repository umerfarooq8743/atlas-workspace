import { findReplace, type FindReplaceOptions } from "../transformations/text";
export interface FindReplaceRequest { input: string; options: FindReplaceOptions }
self.onmessage = (event: MessageEvent<FindReplaceRequest>) => {
  const { input, options } = event.data;
  self.postMessage(findReplace(input, options));
};
