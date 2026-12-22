export const access = "public";
export const methods = ["GET"];
export default async function (req, res) {
  const { category } = req.params;
  if (category !== "darood" && category !== "zikr")
    return res.status(404).send("Unknown category");
  const r = await fetch(
    "https://remembrance24.tanvir-hasan-5133.chatgpt.site/api/photo/" +
      category,
  );
  if (!r.ok) return res.status(404).send("Photo missing");
  res.setHeader("Content-Type", r.headers.get("content-type"));
  res.setHeader("Cache-Control", "public,max-age=120");
  return res.send(Buffer.from(await r.arrayBuffer()));
}
