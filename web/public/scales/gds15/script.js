// 題目資料：每一題的題目文本與計分權重（是=1/0，否=1/0）
const questions = [
  { id: 1, text: "1. 基本上，您對您的生活滿意嗎？", yesScore: 0, noScore: 1 },
  { id: 2, text: "2. 您是否常常感到厭煩？", yesScore: 1, noScore: 0 },
  { id: 3, text: "3. 您是否常常感到，無論做什麼，都沒有用？", yesScore: 1, noScore: 0 },
  { id: 4, text: "4. 您是否比較喜歡待在家裡，而較不喜歡外出或做新的事？", yesScore: 1, noScore: 0 },
  { id: 5, text: "5. 您是否感覺您現在活得很沒有價值？", yesScore: 1, noScore: 0 },
  { id: 6, text: "6. 您是否減少很多的活動和嗜好？", yesScore: 1, noScore: 0 },
  { id: 7, text: "7. 您是否覺得您的生活很空虛？", yesScore: 1, noScore: 0 },
  { id: 8, text: "8. 您是否大部分時間精神都很好？", yesScore: 0, noScore: 1 },
  { id: 9, text: "9. 您害怕將有不幸的事情發生在您身上嗎？", yesScore: 1, noScore: 0 },
  { id: 10, text: "10. 您是否大部分的時間都感到快樂？", yesScore: 0, noScore: 1 },
  { id: 11, text: "11. 您是否覺得您比大多數人有較多記憶的問題？", yesScore: 1, noScore: 0 },
  { id: 12, text: "12. 您是否覺得現在還能活著是很好的事？", yesScore: 0, noScore: 1 },
  { id: 13, text: "13. 您是否覺得精力很充沛？", yesScore: 0, noScore: 1 },
  { id: 14, text: "14. 您是否覺得您現在的情況是沒有希望的？", yesScore: 1, noScore: 0 },
  { id: 15, text: "15. 您是否覺得大部分的人都比您幸福？", yesScore: 1, noScore: 0 }
];

const tbody = document.getElementById("questionsBody");
const form = document.getElementById("gdsForm");
const resultSection = document.getElementById("resultSection");
const btnReset = document.getElementById("btnReset");

// 動態渲染問題列表
function renderQuestions() {
  tbody.innerHTML = questions.map(q => `
    <tr>
      <td class="question-text">${q.text}</td>
      <td class="option-cell">
        <label class="radio-label">
          <input type="radio" name="q_${q.id}" value="yes" class="radio-btn" required />
        </label>
      </td>
      <td class="option-cell">
        <label class="radio-label">
          <input type="radio" name="q_${q.id}" value="no" class="radio-btn" required />
        </label>
      </td>
    </tr>
  `).join("");
}

// 計算分數與評估結果
form.addEventListener("submit", function(e) {
  e.preventDefault();

  let totalScore = 0;
  let allAnswered = true;

  questions.forEach(q => {
    const selected = form.querySelector(`input[name="q_${q.id}"]:checked`);
    if (!selected) {
      allAnswered = false;
    } else {
      totalScore += selected.value === "yes" ? q.yesScore : q.noScore;
    }
  });

  if (!allAnswered) {
    alert("請回答所有題目再進行計算，謝謝！");
    return;
  }

  showResult(totalScore);
});

// 顯示結果
function showResult(score) {
  resultSection.className = "result-box show";
  let title = "";
  let desc = "";
  let levelClass = "";

  if (score <= 5) {
    levelClass = "level-ok";
    title = `評估結果：總分 ${score} 分（健康狀況）`;
    desc = "您的情緒狀態目前處於健康正常範圍，請繼續保持規律作息與社交活動！";
  } else if (score <= 9) {
    levelClass = "level-warn";
    title = `評估結果：總分 ${score} 分（輕微憂鬱傾向）`;
    desc = "目前有輕微憂鬱傾向，建議找信任的家人、朋友聊聊、抒發心情，多安排戶外活動，並持續關注自身情緒變化。";
  } else {
    levelClass = "level-danger";
    title = `評估結果：總分 ${score} 分（需積極關懷與專業醫療諮詢）`;
    desc = "分數已達積極關懷與專業醫療標準。強烈建議尋求身心科/精神科醫師評估，或尋求心理諮商專業協助。可撥打 24小時安心專線 1925 或生命線 1995 尋求即時支持。";
  }

  resultSection.classList.add(levelClass);
  resultSection.innerHTML = `
    <div class="result-title">${title}</div>
    <div class="result-desc">${desc}</div>
  `;

  // 捲動至結果區
  resultSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// 重置表單
btnReset.addEventListener("click", function() {
  resultSection.className = "result-box";
  resultSection.innerHTML = "";
});

// 初始化
renderQuestions();
