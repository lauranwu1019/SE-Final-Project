const items = [
  { id: "q1", label: "1. 睡眠困難，譬如難以入睡、易醒或早醒", isMainFive: true },
  { id: "q2", label: "2. 感覺緊張不安", isMainFive: true },
  { id: "q3", label: "3. 覺得容易苦惱或動怒", isMainFive: true },
  { id: "q4", label: "4. 感覺憂鬱、心情低落", isMainFive: true },
  { id: "q5", label: "5. 覺得比不上別人", isMainFive: true },
  { id: "q6", label: "有自殺的想法", isMainFive: false, isExtra: true }
];

const tbody = document.getElementById("questionsBody");
const form = document.getElementById("bsrsForm");
const resultBox = document.getElementById("resultBox");
const resetBtn = document.getElementById("resetBtn");

function renderRows() {
  tbody.innerHTML = items.map(item => {
    const cells = [0, 1, 2, 3, 4].map(score => `
      <td>
        <label class="option-label">
          <input type="radio" name="${item.id}" value="${score}" />
        </label>
      </td>
    `).join("");

    return `
      <tr class="${item.isExtra ? "extra-row" : ""}">
        <td>${item.label}</td>
        ${cells}
      </tr>
    `;
  }).join("");
}

function getInterpretation(total) {
  if (total <= 5) {
    return {
      levelClass: "ok",
      rangeText: "0–5 分",
      advice: "一般正常範圍。"
    };
  }
  if (total <= 9) {
    return {
      levelClass: "warn",
      rangeText: "6–9 分",
      advice: "輕度情緒困擾，建議找親友談談，抒發情緒。"
    };
  }
  if (total <= 14) {
    return {
      levelClass: "warn",
      rangeText: "10–14 分",
      advice: "中度情緒困擾，建議尋求心理衛生或精神醫療專業諮詢。"
    };
  }
  return {
    levelClass: "alert",
    rangeText: "15 分以上",
    advice: "重中度情緒困擾，建議尋求精神醫療專業諮詢。"
  };
}

form.addEventListener("submit", function (e) {
  e.preventDefault();

  const unanswered = items.filter(item => !form.querySelector(`input[name="${item.id}"]:checked`));
  if (unanswered.length > 0) {
    resultBox.className = "result-box warn";
    resultBox.innerHTML = `
      <div class="score-title">尚有題目未作答</div>
      <div>請完成所有評估項目後再計算分數。</div>
    `;
    return;
  }

  const mainFiveIds = items.filter(i => i.isMainFive).map(i => i.id);
  const totalScore = mainFiveIds.reduce((sum, id) => {
    const checked = form.querySelector(`input[name="${id}"]:checked`);
    return sum + Number(checked.value);
  }, 0);

  const suicideChecked = form.querySelector('input[name="q6"]:checked');
  const suicideScore = suicideChecked ? Number(suicideChecked.value) : 0;
  const info = getInterpretation(totalScore);

  const boxClass = suicideScore >= 2 ? "alert" : info.levelClass;
  const suicideWarningHtml = suicideScore >= 2
    ? `<div class="suicide-alert">提醒：您的「有自殺的想法」評分為 ${suicideScore} 分（2分以上／中等程度），建議尋求精神醫療專業諮詢，也可撥打 24 小時安心專線 1925。</div>`
    : "";

  resultBox.className = `result-box ${boxClass}`;
  resultBox.innerHTML = `
    <div class="score-title">前五題總分：${totalScore} 分（${info.rangeText}）</div>
    <div>${info.advice}</div>
    ${suicideWarningHtml}
  `;
});

resetBtn.addEventListener("click", function () {
  resultBox.className = "result-box";
  resultBox.innerHTML = "";
});

renderRows();
