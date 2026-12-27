import { acceptInstagram } from "../server/protection.mjs";
import { remote } from "./wall.mjs";
export const config = { api: { bodyParser: false } };
export default function handler(req, res) {
  return acceptInstagram(req, res, remote);
}
