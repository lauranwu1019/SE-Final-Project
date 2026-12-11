export type Dataset = "official" | "demo";
export type Entry = {
  id: string;
  name: string;
  city: string;
  district: string;
  address: string;
  phone: string;
  practitioner: string;
  topics: string[];
  schools: string[];
  lat: number | null;
  lng: number | null;
  snapshot: string;
  sources: string[];
  remote: boolean | null;
  service: string;
  quota: string;
  km?: number | null;
  program: null | {
    name: string;
    level: string;
    eligibility: string;
    start: string;
    end: string;
    remaining: number | null;
  };
};
export const topics = [
  "兒童與青少年",
  "家庭與伴侶",
  "情緒與壓力",
  "創傷與復原",
  "成癮與身心",
];
export const schools: Record<string, string> = {
  家庭系統: "從家人互動與關係脈絡一起理解困擾。",
  認知行為: "探索想法、情緒和行動之間的關係。",
  人本取向: "透過傾聽與對話，探索個人的感受與需要。",
};
const rules = [
  ["孩子", "拒學", "不想上學", "青少年"],
  ["伴侶", "家庭", "婚姻"],
  ["壓力", "焦慮", "失眠"],
  ["創傷", "復原"],
  ["成癮", "戒癮"],
];
export const suggest = (text: string) =>
  rules.flatMap((words, i) => {
    const word = words.find((w) => text.includes(w));
    return word ? [{ word, tag: topics[i] }] : [];
  });
export const crisis = (text: string) =>
  ["自殺", "自傷", "想死", "不想活", "結束生命", "傷害自己"].some((w) =>
    text.includes(w),
  );
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch("/api/v1/" + path, options);
  if (!res.ok)
    throw Error(
      res.status === 503
        ? "資料庫暫時無法連線。"
        : "資料讀取失敗，請重新嘗試。",
    );
  return res.json();
}
export const sourceLabel = (r: Entry) =>
  r.id.startsWith("demo-") ? "示範資料" : "官方盤點";
export const sourceNames: Record<string, string> = {
  "173118": "苗栗縣可執行心理諮商之合法機構",
  "123914": "新北市設立心理諮商所及心理治療所",
  "160596": "臺北市可執行通訊心理諮商之心理機構",
  "43827": "高雄市心理諮商機構",
};
