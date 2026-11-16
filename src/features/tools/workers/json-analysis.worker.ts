import { analyzeJson, type JsonAnalysisRequest } from "../transformations/json-analysis";
self.onmessage = async (event: MessageEvent<JsonAnalysisRequest>) => {
  self.postMessage(await analyzeJson(event.data));
};
