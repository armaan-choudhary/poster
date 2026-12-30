import { renderScore } from "./soundscape.mjs";

self.onmessage = ({ data: { name, seed } }) => {
  self.postMessage(renderScore(name, seed));
};
