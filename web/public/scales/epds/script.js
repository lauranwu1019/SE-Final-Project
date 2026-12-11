const epdsQuestions = [
  {
    id: "q1",
    title: "1. 我能開懷的笑並看到事物有趣的一面",
    options: [
      { score: 0, text: "同以前一樣" },
      { score: 1, text: "沒有以前那麼多" },
      { score: 2, text: "肯定比以前少" },
      { score: 3, text: "完全不能" }
    ]
  },
  {
    id: "q2",
    title: "2. 我能夠以快樂的心情來期待事情",
    options: [
      { score: 0, text: "同以前一樣" },
      { score: 1, text: "沒有以前那麼多" },
      { score: 2, text: "肯定比以前少" },
      { score: 3, text: "完全不能" }
    ]
  },
  {
    id: "q3",
    title: "3. 當事情不順利時，我會不必要地責備自己",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q4",
    title: "4. 我會無緣無故感到焦慮和擔心",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q5",
    title: "5. 我會無緣無故感到害怕和驚慌",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q6",
    title: "6. 事情壓得我喘不過氣來",
    options: [
      { score: 3, text: "大多數時候我都不能應付" },
      { score: 2, text: "有時候我不能像平時那樣應付得好" },
      { score: 1, text: "大部分時候我都能像平時那樣應付得好" },
      { score: 0, text: "我一直都能應付得好" }
    ]
  },
  {
    id: "q7",
    title: "7. 我很不開心以致失眠",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q8",
    title: "8. 我感到難過和悲傷",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q9",
    title: "9. 我的不快樂導致我哭泣",
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  },
  {
    id: "q10",
    title: "10. 我會有傷害自己的想法",
    isSelfHarmItem: true,
    options: [
      { score: 3, text: "相當多時候這樣" },
      { score: 2, text: "有時候這樣" },
      { score: 1, text: "很少這樣" },
      { score: 0, text: "沒有這樣" }
    ]
  }
];

const questionsBody = document.getElementById("questionsBody");
const form = document.getElementById("epdsForm");
const resultBox = document.getElementById("resultBox");
const resetBtn = document.getElementById("resetBtn");

function renderTable() {
  questionsBody.innerHTML = epdsQuestions.map(q => {
    const optionCells = q.options.map(opt => `
      <td class="option-cell">
        <label class="option-label">
          <input type="radio" name="${q.id}" value="${opt.score}" />
          <span class="score-badge">${opt.score}</span>
          <span class="option-text">${opt.text}</span>
        </label>
      </td>
    `).join("");

    return `
      <tr>
        <td class="question-cell">${q.title}</td>
        ${optionCells}
      </tr>
    `;
  }).join("");
}

questionsBody.addEventListener("change", function (e) {
  if (e.target.matches('input[type="radio"]')) {
    const row = e.target.closest("tr");
    row.querySelectorAll("td.option-cell").forEach(td => td.classList.remove("selected"));
    e.target.closest("td.option-cell").classList.add("selected");
  }
});

function getResultFeedback(total) {
  if (total <= 9) {
    return {
      levelClass: "level-ok",
      rangeLabel: "9 分以下",
      message: "您的身心狀況不錯，請繼續維持。"
    };
  }
  if (total <= 12) {
    return {
      levelClass: "level-warn",
      rangeLabel: "10～12分",
      message: "請注意～您目前狀況可能有情緒困擾，建議您與身旁的人多聊聊，給心情一個出口，必要時可尋求專業人員協助。"
    };
  }
  return {
    levelClass: "level-danger",
    rangeLabel: "13以上",
    message: "您的身心健康狀況可能需要醫療專業的協助，請找專業醫師協助處理。"
  };
}

form.addEventListener("submit", function (e) {
  e.preventDefault();

  const missing = epdsQuestions.filter(q => !form.querySelector(`input[name="${q.id}"]:checked`));
  if (missing.length > 0) {
    resultBox.className = "result-panel show level-warn";
    resultBox.innerHTML = `
      <div class="result-title">尚有 ${missing.length} 題未完成填寫</div>
      <div>請完成全部 10 題評估後再計算總分。</div>
    `;
    resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return;
  }

  let totalScore = 0;
  let q10Score = 0;

  epdsQuestions.forEach(q => {
    const checked = form.querySelector(`input[name="${q.id}"]:checked`);
    const val = Number(checked.value);
    totalScore += val;
    if (q.isSelfHarmItem) {
      q10Score = val;
    }
  });

  const feedback = getResultFeedback(totalScore);
  const panelClass = q10Score > 0 ? "level-danger" : feedback.levelClass;
  const selfHarmNotice = q10Score > 0
    ? `<div class="self-harm-alert">提醒：您在第 10 題「我會有傷害自己的想法」勾選了 ${q10Score} 分，無論總分為多少，都建議立即尋求專業醫師或撥打 24 小時安心專線 1925 協助。</div>`
    : "";

  resultBox.className = `result-panel show ${panelClass}`;
  resultBox.innerHTML = `
    <div class="result-title">評估總分：${totalScore} 分（${feedback.rangeLabel}）</div>
    <div>${feedback.message}</div>
    ${selfHarmNotice}
  `;
  resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

resetBtn.addEventListener("click", function () {
  questionsBody.querySelectorAll("td.option-cell").forEach(td => td.classList.remove("selected"));
  resultBox.className = "result-panel";
  resultBox.innerHTML = "";
});

renderTable();
