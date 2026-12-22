import { events } from "hatchable";
export const access = "public";
export const methods = ["GET"];
export default async function (req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.json(await events.grant(["community"], { ttl: 900 }));
}
