import lexicon from "../../data/lexicon.json";
import programs from "../../data/programs.json";

export type Dataset = "official" | "demo";
export type Entry = {
  id: string;
  name: string;
  city: string;
  district: string;
  phone: string;
  practitioner: string;
  topics: string[];
  methods: string[];
  schools: string[];
  snapshot: string;
  sources: string[];
  remote: boolean | null;
  service: string;
  quota: string;
  program: null | {
    name: string;
    level: string;
    eligibility: string;
    start: string;
    end: string;
    remaining: number | null;
  };
};
export type TopicSuggestion = {
  tag: string;
  word: string;
  methods: { name: string; plain: string; word: string }[];
};
export type Program = (typeof programs)[number];
export const topics = lexicon.topics.map(({ name }) => name);
export const methods = lexicon.methods;
export const programsList: Program[] = programs;
export const programAudiences = [
  ...new Set(programs.map(({ audienceGroup }) => audienceGroup)),
];
export const methodDescriptions = Object.fromEntries(
  methods.map(({ name, plain }) => [name, plain]),
);
export const schools: Record<string, string> = {
  家庭系統: "從家人互動與關係脈絡一起理解困擾。",
  認知行為: "探索想法、情緒和行動之間的關係。",
  人本取向: "透過傾聽與對話，探索個人的感受與需要。",
};
export const suggest = (text: string): TopicSuggestion[] => {
  const normalizedText = text.toLocaleLowerCase();
  return lexicon.topics.flatMap(({ name, words }) => {
    const matchedWords = words.filter((word) =>
      normalizedText.includes(word.toLocaleLowerCase()),
    );
    if (!matchedWords.length) return [];
    const matchedMethods = lexicon.methods
      .filter((method) => method.topic === name)
      .flatMap((method) => {
        const cues = method.cues.filter((cue) =>
          normalizedText.includes(cue.toLocaleLowerCase()),
        );
        return cues.length
          ? [{ name: method.name, plain: method.plain, word: cues.join("、") }]
          : [];
      });
    return [
      { tag: name, word: matchedWords.join("、"), methods: matchedMethods },
    ];
  });
};
export const crisis = (text: string) =>
  lexicon.crisisWords.some((word) =>
    text.toLocaleLowerCase().includes(word.toLocaleLowerCase()),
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
