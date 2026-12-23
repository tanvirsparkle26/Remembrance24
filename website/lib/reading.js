// Replace only the original Zikr 50K reading. Keep newer admin edits and activity records intact.
export function currentReading(data) {
  for (const list of [data?.groups]) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      if (item.category === "zikr" && item.id === "zikr-50k" && item.reading === "zikr" &&
          item.version === 1 && item.latin === "Subḥān Allāh") {
        Object.assign(item, {
          arabic: "لَا إِلَٰهَ إِلَّا اللَّهُ",
          latin: "Lā ilāha illā Allāh",
          english: "There is no god but Allah.",
          bangla: "আল্লাহ ছাড়া কোনো ইলাহ নেই।"
        });
      }
    }
  }
  return data;
}
