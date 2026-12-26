// Deterministic curriculum expander & smart random quiz generator
// Ensures every Math lesson has 60 questions and every English lesson has 30 questions
// plus an offline English + Math random generator and optional Gemini AI integration.

const QuizBankExt = (() => {
  // Deterministic PRNG (Mulberry32) so initial 60/30 lesson banks stay stable across reloads
  function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rInt(rng, min, max) {
    return Math.floor(rng() * (max - min + 1)) + min;
  }

  function pick(rng, arr) {
    return arr[Math.floor(rng() * arr.length)];
  }

  function shuffle(rng, arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  function numericOptions(rng, correct, spread = 4, minVal = 0, suffix = "") {
    const vals = new Set([correct]);
    let guard = 0;
    while (vals.size < 4 && guard < 100) {
      guard++;
      const step = rInt(rng, 1, Math.max(2, spread));
      const candidate = correct + (rng() < 0.5 ? step : -step);
      if (candidate >= minVal && candidate !== correct) vals.add(candidate);
    }
    while (vals.size < 4) {
      vals.add(correct + vals.size);
    }
    const raw = shuffle(rng, Array.from(vals));
    const options = raw.map((v) => `${v}${suffix}`);
    return { options, answer: raw.indexOf(correct) };
  }

  function decimalOptions(rng, correct, digits = 2, stepScale = 0.25, suffix = "") {
    const fmt = (n) => n.toFixed(digits).replace(/\.?0+$/, "").replace(".", ",");
    const correctStr = fmt(correct) + suffix;
    const set = new Set([correctStr]);
    const deltas = [stepScale, -stepScale, stepScale * 2, -stepScale * 2, 1, -1, 0.5, -0.5, 0.1, -0.1];
    let guard = 0;
    while (set.size < 4 && guard < 60) {
      guard++;
      const d = pick(rng, deltas);
      const val = Number((correct + d).toFixed(digits));
      if (val >= 0) {
        const s = fmt(val) + suffix;
        if (s !== correctStr) set.add(s);
      }
    }
    const options = shuffle(rng, Array.from(set));
    return { options, answer: options.indexOf(correctStr) };
  }

  function textOptions(rng, correct, distractors) {
    const uniq = Array.from(new Set(distractors.filter((d) => d !== correct)));
    const chosen = shuffle(rng, uniq).slice(0, 3);
    const options = shuffle(rng, [correct, ...chosen]);
    return { options, answer: options.indexOf(correct) };
  }

  function gcd(a, b) {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  const KID_NAMES = ["An", "Bảo", "Chi", "Dũng", "Hà", "Huy", "Lan", "Linh", "Minh", "My", "Nam", "Ngọc", "Phong", "Quân", "Thảo", "Trang", "Vy"];
  const COUNT_ITEMS = [
    { name: "quả táo", emoji: "🍎" },
    { name: "ngôi sao", emoji: "⭐" },
    { name: "bông hoa", emoji: "🌸" },
    { name: "quả cam", emoji: "🍊" },
    { name: "chiếc lá", emoji: "🍀" },
    { name: "viên kẹo", emoji: "🍬" },
    { name: "chú cá", emoji: "🐟" },
    { name: "quả bóng bay", emoji: "🎈" },
  ];

  // ---------- MATH GENERATORS PER LESSON ----------
  function makeMathQuestion(lessonId, idx, rng) {
    const id = `${lessonId}-gen-${idx + 1}`;
    const name = pick(rng, KID_NAMES);
    const item = pick(rng, COUNT_ITEMS);

    switch (lessonId) {
      case "g1-math-1": {
        const mode = idx % 5;
        if (mode === 0) {
          const n = rInt(rng, 2, 10);
          const opt = numericOptions(rng, n, 3, 1, ` ${item.name}`);
          return {
            id,
            prompt: `Có mấy ${item.name} trên màn hình?`,
            visual: item.emoji.repeat(n),
            ...opt,
            hint: "Em hãy đếm lần lượt từng hình từ trái sang phải nhé!",
            explain: `Đếm lần lượt từ 1 đến ${n}, có tất cả ${n} ${item.name}.`,
          };
        }
        if (mode === 1 || mode === 2) {
          const a = rInt(rng, 1, 9);
          const b = rInt(rng, 1, 10 - a);
          const ans = a + b;
          const opt = numericOptions(rng, ans, 3, 1);
          return {
            id,
            prompt: `${a} + ${b} = ?`,
            visual: `${a <= 6 ? item.emoji.repeat(a) : a}  +  ${b <= 6 ? item.emoji.repeat(b) : b}`,
            ...opt,
            hint: `Đếm thêm ${b} sau số ${a} nhé!`,
            explain: `${a} + ${b} = ${ans}.`,
          };
        }
        if (mode === 3) {
          let a = rInt(rng, 1, 10);
          let b = rInt(rng, 1, 10);
          while (a === b) b = rInt(rng, 1, 10);
          const askBigger = rng() < 0.5;
          const correctVal = askBigger ? Math.max(a, b) : Math.min(a, b);
          return {
            id,
            prompt: `Số nào ${askBigger ? "lớn hơn" : "bé hơn"} trong hai số ${a} và ${b}?`,
            visual: `${a}  ❓  ${b}`,
            options: [`Số ${a}`, `Số ${b}`, "Hai số bằng nhau", "Không so sánh được"],
            answer: correctVal === a ? 0 : 1,
            hint: `Khi đếm từ 1 đến 10, số đứng ${askBigger ? "sau" : "trước"} sẽ ${askBigger ? "lớn hơn" : "bé hơn"}.`,
            explain: `Trong hai số ${a} và ${b}, số ${correctVal} ${askBigger ? "lớn hơn" : "bé hơn"}.`,
          };
        }
        const a = rInt(rng, 1, 6);
        const b = rInt(rng, 1, 10 - a);
        const ans = a + b;
        const opt = numericOptions(rng, ans, 3, 1, ` ${item.name}`);
        return {
          id,
          prompt: `${name} có ${a} ${item.name}, mẹ cho thêm ${b} ${item.name}. ${name} có tất cả bao nhiêu?`,
          visual: `${item.emoji.repeat(a)}  +  ${item.emoji.repeat(b)}`,
          ...opt,
          hint: `Ta làm phép cộng: ${a} + ${b}.`,
          explain: `${name} có tất cả: ${a} + ${b} = ${ans} (${item.name}).`,
        };
      }

      case "g1-math-2": {
        const mode = idx % 5;
        if (mode === 0 || mode === 1) {
          const a = rInt(rng, 3, 10);
          const b = rInt(rng, 1, a - 1);
          const ans = a - b;
          const opt = numericOptions(rng, ans, 3, 0);
          return {
            id,
            prompt: `${a} − ${b} = ?`,
            visual: `${a}  −  ${b}  =  ?`,
            ...opt,
            hint: `Đếm lùi ${b} bước từ số ${a}.`,
            explain: `${a} − ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const n = rInt(rng, 1, 18);
          const askNext = rng() < 0.5;
          const ans = askNext ? n + 1 : n - 1;
          const opt = numericOptions(rng, ans, 3, 0);
          return {
            id,
            prompt: `Số liền ${askNext ? "sau" : "trước"} của số ${n} là số nào?`,
            visual: askNext ? `${n} → ❓` : `❓ → ${n}`,
            ...opt,
            hint: askNext ? `Lấy ${n} cộng thêm 1.` : `Lấy ${n} bớt đi 1.`,
            explain: `Số liền ${askNext ? "sau" : "trước"} của ${n} là ${ans}.`,
          };
        }
        if (mode === 3) {
          const a = rInt(rng, 4, 10);
          const b = rInt(rng, 1, a - 1);
          const ans = a - b;
          const opt = numericOptions(rng, ans, 3, 0, ` ${item.name}`);
          return {
            id,
            prompt: `Có ${a} ${item.name}, ${name} tặng bạn ${b} ${item.name}. Còn lại bao nhiêu?`,
            visual: `${item.emoji.repeat(Math.min(a, 10))} (bớt ${b})`,
            ...opt,
            hint: `Bớt đi thì làm phép trừ: ${a} − ${b}.`,
            explain: `Còn lại: ${a} − ${b} = ${ans} (${item.name}).`,
          };
        }
        const shapes = [
          { q: "Hình nào có 4 cạnh bằng nhau?", v: "⬜  🔺  ⚪", a: "Hình vuông", d: ["Hình tam giác", "Hình tròn", "Hình bầu dục"], e: "Hình vuông có 4 cạnh bằng nhau và 4 góc vuông." },
          { q: "Hình nào không có cạnh thẳng nào?", v: "⚪  ⬜  ▭", a: "Hình tròn", d: ["Hình vuông", "Hình chữ nhật", "Hình tam giác"], e: "Hình tròn có đường bao cong khép kín, không có cạnh thẳng." },
          { q: "Hình nào có 3 góc và 3 cạnh?", v: "🔺  ⬜  ⚪", a: "Hình tam giác", d: ["Hình vuông", "Hình tròn", "Hình chữ nhật"], e: "Hình tam giác có 3 cạnh và 3 góc." },
          { q: "Cửa ra vào thường có dạng hình gì?", v: "🚪", a: "Hình chữ nhật", d: ["Hình tròn", "Hình tam giác", "Hình ngôi sao"], e: "Cửa ra vào thường có 2 cạnh dài và 2 cạnh ngắn bằng nhau: hình chữ nhật." },
        ];
        const s = shapes[idx % shapes.length];
        return {
          id,
          prompt: s.q,
          visual: s.v,
          ...textOptions(rng, s.a, s.d),
          hint: "Em hãy quan sát số cạnh và hình dáng của từng hình nhé!",
          explain: s.e,
        };
      }

      case "g2-math-1": {
        const mode = idx % 5;
        if (mode === 0) {
          const a = rInt(rng, 14, 68);
          const b = rInt(rng, 12, 99 - a);
          const ans = a + b;
          return {
            id,
            prompt: `${a} + ${b} = ?`,
            visual: `${a} + ${b}`,
            ...numericOptions(rng, ans, 8, 10),
            hint: "Cộng hàng đơn vị trước, rồi nhớ sang hàng chục nếu từ 10 trở lên.",
            explain: `${a} + ${b} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 35, 98);
          const b = rInt(rng, 12, a - 10);
          const ans = a - b;
          return {
            id,
            prompt: `${a} − ${b} = ?`,
            visual: `${a} − ${b}`,
            ...numericOptions(rng, ans, 8, 1),
            hint: "Trừ hàng đơn vị trước, mượn 1 chục khi số trừ lớn hơn.",
            explain: `${a} − ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const x = rInt(rng, 11, 55);
          const b = rInt(rng, 8, 39);
          const total = x + b;
          return {
            id,
            prompt: `Tìm x:  x + ${b} = ${total}`,
            visual: `❓ + ${b} = ${total}`,
            ...numericOptions(rng, x, 6, 1),
            hint: `Lấy tổng ${total} trừ đi ${b}.`,
            explain: `x = ${total} − ${b} = ${x}.`,
          };
        }
        if (mode === 3) {
          const a = rInt(rng, 30, 80);
          const b = rInt(rng, 12, a - 5);
          const ans = a - b;
          return {
            id,
            prompt: `${name} có ${a} viên bi, cho bạn ${b} viên bi. Hỏi ${name} còn lại bao nhiêu viên?`,
            visual: `🔮 ${a} − ${b} = ?`,
            ...numericOptions(rng, ans, 6, 1, " viên"),
            hint: `Ta làm phép trừ: ${a} − ${b}.`,
            explain: `Còn lại: ${a} − ${b} = ${ans} (viên bi).`,
          };
        }
        const a = rInt(rng, 15, 50);
        const b = rInt(rng, 10, 45);
        const ans = a + b;
        return {
          id,
          prompt: `Lớp có ${a} quyển vở, cô mua thêm ${b} quyển nữa. Hỏi có tất cả bao nhiêu quyển?`,
          visual: `📓 ${a} + ${b} = ?`,
          ...numericOptions(rng, ans, 7, 10, " quyển"),
          hint: `Ta làm phép cộng: ${a} + ${b}.`,
          explain: `Tổng cộng: ${a} + ${b} = ${ans} (quyển vở).`,
        };
      }

      case "g2-math-2": {
        const mode = idx % 5;
        if (mode === 0 || mode === 1) {
          const base = rng() < 0.5 ? 2 : 5;
          const b = rInt(rng, 2, 10);
          const ans = base * b;
          return {
            id,
            prompt: `${base} × ${b} = ?`,
            visual: `${base} × ${b}`,
            ...numericOptions(rng, ans, base === 2 ? 4 : 10, 2),
            hint: `Nhẩm bảng nhân ${base} hoặc cộng số ${base} lặp lại ${b} lần.`,
            explain: `${base} × ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const hr = rInt(rng, 1, 12);
          const isHalf = rng() < 0.35;
          const min = isHalf ? 30 : 0;
          const label = isHalf ? `${hr} giờ 30 phút` : `${hr} giờ đúng`;
          const alt1 = isHalf ? `${hr} giờ đúng` : `${(hr % 12) + 1} giờ đúng`;
          const alt2 = `${((hr + 1) % 12) + 1} giờ ${isHalf ? "30 phút" : "đúng"}`;
          const alt3 = `${hr === 1 ? 12 : hr - 1} giờ ${isHalf ? "15 phút" : "30 phút"}`;
          return {
            id,
            prompt: "Đồng hồ dưới đây đang chỉ mấy giờ?",
            clockHour: hr,
            clockMin: min,
            ...textOptions(rng, label, [alt1, alt2, alt3]),
            hint: isHalf ? "Kim dài chỉ số 6 là 30 phút (rưỡi)." : "Kim dài chỉ số 12 là giờ đúng.",
            explain: `Đồng hồ chỉ ${label}.`,
          };
        }
        if (mode === 3) {
          const dm = rInt(rng, 2, 9);
          const ans = dm * 10;
          return {
            id,
            prompt: `${dm} dm (đề-xi-mét) bằng bao nhiêu cm?`,
            visual: `📏 ${dm} dm = ? cm`,
            ...numericOptions(rng, ans, 10, 10, " cm"),
            hint: "1 dm = 10 cm.",
            explain: `${dm} dm = ${dm} × 10 = ${ans} cm.`,
          };
        }
        const groups = rInt(rng, 2, 8);
        const each = pick(rng, [2, 5]);
        const ans = groups * each;
        return {
          id,
          prompt: `Có ${groups} đĩa cam, mỗi đĩa có ${each} quả cam. Có tất cả bao nhiêu quả cam?`,
          visual: `🍊 ${each} quả × ${groups} đĩa`,
          ...numericOptions(rng, ans, 5, 2, " quả"),
          hint: `Ta lấy ${each} × ${groups}.`,
          explain: `Tổng số cam: ${each} × ${groups} = ${ans} (quả).`,
        };
      }

      case "g3-math-1": {
        const mode = idx % 5;
        if (mode === 0) {
          const a = rInt(rng, 6, 9);
          const b = rInt(rng, 3, 9);
          const ans = a * b;
          return {
            id,
            prompt: `${a} × ${b} = ?`,
            visual: `${a} × ${b}`,
            ...numericOptions(rng, ans, 8, 6),
            hint: `Nhẩm bảng nhân ${a}!`,
            explain: `${a} × ${b} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const b = rInt(rng, 6, 9);
          const q = rInt(rng, 2, 9);
          const a = b * q;
          return {
            id,
            prompt: `${a} ÷ ${b} = ?`,
            visual: `${a} ÷ ${b}`,
            ...numericOptions(rng, q, 3, 1),
            hint: `${b} nhân mấy bằng ${a}?`,
            explain: `${a} ÷ ${b} = ${q} (vì ${b} × ${q} = ${a}).`,
          };
        }
        if (mode === 2) {
          const a = rInt(rng, 5, 25);
          const b = rInt(rng, 2, 9);
          const c = rInt(rng, 3, 8);
          const ans = a + b * c;
          return {
            id,
            prompt: `Tính giá trị biểu thức: ${a} + ${b} × ${c} = ?`,
            visual: `${a} + ${b} × ${c}`,
            ...numericOptions(rng, ans, 10, 5),
            hint: "Quy tắc: nhân chia trước, cộng trừ sau!",
            explain: `${b} × ${c} = ${b * c}, sau đó ${a} + ${b * c} = ${ans}.`,
          };
        }
        if (mode === 3) {
          const n = rInt(rng, 6, 9);
          const times = rInt(rng, 4, 8);
          const ans = n * times;
          return {
            id,
            prompt: `Gấp số ${n} lên ${times} lần ta được số nào?`,
            visual: `${n} × ${times} = ?`,
            ...numericOptions(rng, ans, 7, 10),
            hint: "'Gấp lên' nghĩa là làm phép nhân.",
            explain: `${n} × ${times} = ${ans}.`,
          };
        }
        const bags = rInt(rng, 6, 9);
        const each = rInt(rng, 4, 9);
        const total = bags * each;
        return {
          id,
          prompt: `Có ${total} chiếc bánh xếp đều vào ${bags} hộp. Mỗi hộp có mấy chiếc bánh?`,
          visual: `🧁 ${total} ÷ ${bags} = ?`,
          ...numericOptions(rng, each, 3, 1, " chiếc"),
          hint: `Ta làm phép chia: ${total} ÷ ${bags}.`,
          explain: `Mỗi hộp có: ${total} ÷ ${bags} = ${each} (chiếc bánh).`,
        };
      }

      case "g3-math-2": {
        const mode = idx % 5;
        if (mode === 0) {
          const s = rInt(rng, 3, 18);
          const p = s * 4;
          return {
            id,
            prompt: `Hình vuông cạnh ${s} cm có chu vi là bao nhiêu?`,
            visual: `⬜ cạnh ${s} cm`,
            ...numericOptions(rng, p, 8, 8, " cm"),
            hint: "Chu vi hình vuông = cạnh × 4.",
            explain: `${s} × 4 = ${p} (cm).`,
          };
        }
        if (mode === 1) {
          const l = rInt(rng, 6, 18);
          const w = rInt(rng, 3, l - 2);
          const p = (l + w) * 2;
          return {
            id,
            prompt: `Hình chữ nhật dài ${l} cm, rộng ${w} cm có chu vi là:`,
            visual: `▭ ${l} cm × ${w} cm`,
            ...numericOptions(rng, p, 8, 10, " cm"),
            hint: "Chu vi hình chữ nhật = (dài + rộng) × 2.",
            explain: `(${l} + ${w}) × 2 = ${p} (cm).`,
          };
        }
        if (mode === 2) {
          const m = rInt(rng, 2, 9);
          const cm = rInt(rng, 5, 80);
          const ans = m * 100 + cm;
          return {
            id,
            prompt: `${m} m ${cm} cm bằng bao nhiêu cm?`,
            visual: `📏 ${m} m ${cm} cm = ? cm`,
            ...numericOptions(rng, ans, 20, 100, " cm"),
            hint: "1 m = 100 cm.",
            explain: `${m} m = ${m * 100} cm; cộng ${cm} cm = ${ans} cm.`,
          };
        }
        if (mode === 3) {
          const hr = rInt(rng, 1, 12);
          const min = pick(rng, [0, 15, 30, 45]);
          const label = min === 0 ? `${hr} giờ đúng` : `${hr} giờ ${min} phút`;
          const alt1 = `${hr} giờ ${(min + 15) % 60} phút`;
          const alt2 = `${(hr % 12) + 1} giờ ${min === 0 ? 30 : min} phút`;
          const alt3 = `${hr} giờ ${(min + 30) % 60} phút`;
          return {
            id,
            prompt: "Đồng hồ chỉ mấy giờ?",
            clockHour: hr,
            clockMin: min,
            ...textOptions(rng, label, [alt1, alt2, alt3]),
            hint: "Kim dài mỗi khoảng số là 5 phút.",
            explain: `Đồng hồ chỉ ${label}.`,
          };
        }
        const n = rInt(rng, 200, 999);
        const ans = n - 1;
        return {
          id,
          prompt: `Số liền trước của ${n} là số nào?`,
          visual: `❓ → ${n}`,
          ...numericOptions(rng, ans, 4, 100),
          hint: `Lấy ${n} trừ đi 1.`,
          explain: `${n} − 1 = ${ans}.`,
        };
      }

      case "g4-math-1": {
        const mode = idx % 5;
        if (mode === 0) {
          const den = pick(rng, [3, 4, 5, 6, 8]);
          const num = rInt(rng, 1, den - 1);
          const correct = `${num}/${den}`;
          const distractors = [
            `${Math.min(den, num + 1)}/${den}`,
            `${Math.max(1, num - 1)}/${den}`,
            `${den}/${num}`,
            `${num}/${den + 2}`,
            `${num + 1}/${den + 1}`,
          ];
          return {
            id,
            prompt: "Phần tô màu của hình tròn biểu diễn phân số nào?",
            fraction: { num, den },
            ...textOptions(rng, correct, distractors),
            hint: "Tử số là số phần tô màu, mẫu số là tổng số phần bằng nhau.",
            explain: `Hình chia ${den} phần bằng nhau, tô màu ${num} phần → ${num}/${den}.`,
          };
        }
        if (mode === 1) {
          const basePairs = [[1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5], [4, 5]];
          const [rn, rd] = pick(rng, basePairs);
          const k = rInt(rng, 2, 6);
          const n = rn * k;
          const d = rd * k;
          const correct = `${rn}/${rd}`;
          return {
            id,
            prompt: `Rút gọn phân số ${n}/${d} ta được phân số tối giản:`,
            visual: `${n}/${d} = ?`,
            ...textOptions(rng, correct, [`${rn + 1}/${rd + 1}`, `${rn}/${rd + 1}`, `${Math.max(1, rn * 2)}/${rd * 2}`, `${rd}/${rn}`]),
            hint: `Chia cả tử và mẫu cho ${k}.`,
            explain: `${n}÷${k} = ${rn} và ${d}÷${k} = ${rd} → ${correct}.`,
          };
        }
        if (mode === 2) {
          const den = rInt(rng, 5, 15);
          const a = rInt(rng, 1, Math.floor(den / 2));
          const b = rInt(rng, 1, den - a);
          const sum = a + b;
          const correct = `${sum}/${den}`;
          return {
            id,
            prompt: `Tính: ${a}/${den} + ${b}/${den} = ?`,
            visual: `${a}/${den} + ${b}/${den}`,
            ...textOptions(rng, correct, [`${sum}/${den * 2}`, `${Math.max(1, sum - 1)}/${den}`, `${sum + 1}/${den}`, `${a * b}/${den}`]),
            hint: "Cùng mẫu số: cộng tử số, giữ nguyên mẫu số.",
            explain: `(${a} + ${b})/${den} = ${correct}.`,
          };
        }
        if (mode === 3) {
          const den = pick(rng, [2, 3, 4, 5]);
          const num = rInt(rng, 1, den - 1);
          const mult = rInt(rng, 3, 12);
          const total = den * mult;
          const ans = num * mult;
          return {
            id,
            prompt: `${num}/${den} của ${total} là bao nhiêu?`,
            visual: `${num}/${den} × ${total} = ?`,
            ...numericOptions(rng, ans, 6, 1),
            hint: `Lấy ${total} chia ${den}, rồi nhân ${num}.`,
            explain: `${total} ÷ ${den} × ${num} = ${ans}.`,
          };
        }
        const den = rInt(rng, 4, 12);
        const big = den + rInt(rng, 1, 5);
        const correct = `${big}/${den}`;
        return {
          id,
          prompt: "Phân số nào dưới đây lớn hơn 1?",
          visual: "So sánh với 1",
          ...textOptions(rng, correct, [
            `${den - 1}/${den}`,
            `${den}/${den}`,
            `${Math.max(1, den - 2)}/${den + 1}`,
            `2/${den + 3}`,
          ]),
          hint: "Phân số lớn hơn 1 có tử số lớn hơn mẫu số.",
          explain: `Vì ${big} > ${den} nên ${big}/${den} > 1.`,
        };
      }

      case "g4-math-2": {
        const mode = idx % 5;
        if (mode === 0) {
          const avg = rInt(rng, 6, 25);
          const d = rInt(rng, 1, 5);
          const a = avg - d;
          const b = avg;
          const c = avg + d;
          return {
            id,
            prompt: `Trung bình cộng của ba số ${a}, ${b} và ${c} là:`,
            visual: `(${a} + ${b} + ${c}) ÷ 3`,
            ...numericOptions(rng, avg, 4, 1),
            hint: "Cộng 3 số lại rồi chia cho 3.",
            explain: `(${a} + ${b} + ${c}) ÷ 3 = ${a + b + c} ÷ 3 = ${avg}.`,
          };
        }
        if (mode === 1) {
          const l = rInt(rng, 8, 25);
          const w = rInt(rng, 4, 12);
          const area = l * w;
          return {
            id,
            prompt: `Diện tích hình chữ nhật dài ${l} m, rộng ${w} m là:`,
            visual: `▭ ${l} m × ${w} m`,
            ...numericOptions(rng, area, 12, 10, " m²"),
            hint: "Diện tích hình chữ nhật = dài × rộng.",
            explain: `${l} × ${w} = ${area} (m²).`,
          };
        }
        if (mode === 2) {
          const ans = rInt(rng, 20, 99) * 5;
          const bad = [];
          while (bad.length < 3) {
            const c = rInt(rng, 100, 500);
            if (c % 5 !== 0 && !bad.includes(String(c))) bad.push(String(c));
          }
          return {
            id,
            prompt: "Số nào dưới đây chia hết cho 5?",
            visual: "Dấu hiệu chia hết cho 5",
            ...textOptions(rng, String(ans), bad),
            hint: "Số chia hết cho 5 tận cùng là 0 hoặc 5.",
            explain: `Số ${ans} có chữ số tận cùng là ${ans % 10} nên chia hết cho 5.`,
          };
        }
        if (mode === 3) {
          const tan = rInt(rng, 1, 7);
          const kg = rInt(rng, 5, 95) * 5;
          const ans = tan * 1000 + kg;
          return {
            id,
            prompt: `${tan} tấn ${kg} kg bằng bao nhiêu kg?`,
            visual: "1 tấn = 1 000 kg",
            ...numericOptions(rng, ans, 100, 1000, " kg"),
            hint: `${tan} tấn = ${tan * 1000} kg, rồi cộng thêm ${kg} kg.`,
            explain: `${tan * 1000} + ${kg} = ${ans} (kg).`,
          };
        }
        const ans = rInt(rng, 40, 150) * 3;
        const bad = [];
        while (bad.length < 3) {
          const c = rInt(rng, 120, 460);
          if (c % 3 !== 0 && !bad.includes(String(c))) bad.push(String(c));
        }
        return {
          id,
          prompt: "Số nào dưới đây chia hết cho 3?",
          visual: "Dấu hiệu chia hết cho 3",
          ...textOptions(rng, String(ans), bad),
          hint: "Cộng các chữ số lại: nếu tổng chia hết cho 3 thì số đó chia hết cho 3.",
          explain: `Số ${ans} có tổng các chữ số chia hết cho 3.`,
        };
      }

      case "g5-math-1": {
        const mode = idx % 5;
        if (mode === 0) {
          const a = rInt(rng, 12, 85) / 10;
          const b = rInt(rng, 11, 79) / 10;
          const ans = Number((a + b).toFixed(2));
          return {
            id,
            prompt: `Tính: ${String(a).replace(".", ",")} + ${String(b).replace(".", ",")} = ?`,
            visual: `${String(a).replace(".", ",")} + ${String(b).replace(".", ",")}`,
            ...decimalOptions(rng, ans, 1, 0.2),
            hint: "Đặt thẳng cột dấu phẩy rồi cộng như số tự nhiên.",
            explain: `${String(a).replace(".", ",")} + ${String(b).replace(".", ",")} = ${String(ans).replace(".", ",")}.`,
          };
        }
        if (mode === 1) {
          const pct = pick(rng, [10, 20, 25, 50, 75]);
          const div = pct === 25 ? 4 : pct === 20 ? 5 : pct === 10 ? 10 : pct === 50 ? 2 : 4;
          const base = div * rInt(rng, 5, 40);
          const ans = (base * pct) / 100;
          return {
            id,
            prompt: `${pct}% của ${base} bằng bao nhiêu?`,
            visual: `${pct}% × ${base}`,
            ...numericOptions(rng, ans, 10, 1),
            hint: `Tính: ${base} × ${pct} ÷ 100.`,
            explain: `${pct}% của ${base} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const pairs = [
            { f: "1/4", p: "25%" }, { f: "1/2", p: "50%" }, { f: "3/4", p: "75%" },
            { f: "1/5", p: "20%" }, { f: "2/5", p: "40%" }, { f: "3/5", p: "60%" },
            { f: "4/5", p: "80%" }, { f: "1/10", p: "10%" }, { f: "3/10", p: "30%" },
          ];
          const chosen = pick(rng, pairs);
          return {
            id,
            prompt: `Phân số ${chosen.f} viết dưới dạng tỉ số phần trăm là:`,
            visual: `${chosen.f} = ? %`,
            ...textOptions(rng, chosen.p, pairs.map((x) => x.p)),
            hint: "Lấy tử số chia mẫu số, rồi nhân 100%.",
            explain: `${chosen.f} = ${chosen.p}.`,
          };
        }
        if (mode === 3) {
          const a = rInt(rng, 11, 45) / 10;
          const b = rInt(rng, 2, 8);
          const ans = Number((a * b).toFixed(1));
          return {
            id,
            prompt: `Tính: ${String(a).replace(".", ",")} × ${b} = ?`,
            visual: `${String(a).replace(".", ",")} × ${b}`,
            ...decimalOptions(rng, ans, 1, 0.5),
            hint: "Nhân như số tự nhiên rồi đặt dấu phẩy cho đúng 1 chữ số thập phân.",
            explain: `${String(a).replace(".", ",")} × ${b} = ${String(ans).replace(".", ",")}.`,
          };
        }
        const total = rInt(rng, 2, 8) * 10;
        const pct = pick(rng, [20, 30, 40, 50, 60]);
        const ans = (total * pct) / 100;
        return {
          id,
          prompt: `Lớp học có ${total} học sinh, trong đó ${pct}% là nữ. Hỏi có bao nhiêu học sinh nữ?`,
          visual: `${total} học sinh · ${pct}% nữ`,
          ...numericOptions(rng, ans, 5, 1, " bạn"),
          hint: `Số học sinh nữ = ${total} × ${pct} ÷ 100.`,
          explain: `${total} × ${pct} ÷ 100 = ${ans} (bạn nữ).`,
        };
      }

      case "g1-math-3": {
        const mode = idx % 4;
        if (mode === 0 || mode === 1) {
          const a = rInt(rng, 6, 14);
          const b = rInt(rng, 2, 20 - a);
          const ans = a + b;
          return {
            id,
            prompt: `${a} + ${b} = ?`,
            visual: `${a} + ${b} = ?`,
            ...numericOptions(rng, ans, 4, 2),
            hint: `Đếm tiếp ${b} bước sau số ${a} nhé!`,
            explain: `${a} + ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const a = rInt(rng, 11, 20);
          const b = rInt(rng, 2, a - 1);
          const ans = a - b;
          return {
            id,
            prompt: `${a} − ${b} = ?`,
            visual: `${a} − ${b} = ?`,
            ...numericOptions(rng, ans, 4, 1),
            hint: `Tách ${a} = 10 + ${a - 10} rồi trừ nhé!`,
            explain: `${a} − ${b} = ${ans}.`,
          };
        }
        const a = rInt(rng, 7, 13);
        const b = rInt(rng, 3, 20 - a);
        const ans = a + b;
        return {
          id,
          prompt: `${name} có ${a} ${item.name}, bạn tặng thêm ${b} ${item.name}. Hỏi có tất cả bao nhiêu?`,
          visual: `${item.emoji} ${a} + ${b} = ?`,
          ...numericOptions(rng, ans, 4, 5, ` ${item.name}`),
          hint: `Ta làm phép cộng: ${a} + ${b}.`,
          explain: `${a} + ${b} = ${ans} (${item.name}).`,
        };
      }

      case "g1-math-4": {
        const mode = idx % 4;
        if (mode === 0) {
          const a = rInt(rng, 1, 7) * 10;
          const b = rInt(rng, 1, 9 - a / 10) * 10;
          const ans = a + b;
          return {
            id,
            prompt: `${a} + ${b} = ?`,
            visual: `${a / 10} chục + ${b / 10} chục`,
            ...numericOptions(rng, ans, 20, 10),
            hint: `Cộng ${a / 10} chục với ${b / 10} chục.`,
            explain: `${a} + ${b} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 3, 9) * 10;
          const b = rInt(rng, 1, a / 10 - 1) * 10;
          const ans = a - b;
          return {
            id,
            prompt: `${a} − ${b} = ?`,
            visual: `${a / 10} chục − ${b / 10} chục`,
            ...numericOptions(rng, ans, 20, 10),
            hint: `Lấy ${a / 10} chục trừ ${b / 10} chục.`,
            explain: `${a} − ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const chuc = rInt(rng, 2, 9);
          const ans = chuc * 10;
          return {
            id,
            prompt: `Số gồm ${chuc} chục và 0 đơn vị là số nào?`,
            visual: `${chuc} chục = ?`,
            ...numericOptions(rng, ans, 10, 10),
            hint: "1 chục bằng 10.",
            explain: `${chuc} chục = ${ans}.`,
          };
        }
        const a = rInt(rng, 3, 12);
        const b = rInt(rng, 2, 8);
        const ans = a + b;
        return {
          id,
          prompt: `Sợi dây dài ${a} cm, nối thêm ${b} cm nữa. Tổng độ dài là bao nhiêu?`,
          visual: `📏 ${a} cm + ${b} cm`,
          ...numericOptions(rng, ans, 4, 2, " cm"),
          hint: `Cộng hai độ dài lại: ${a} + ${b}.`,
          explain: `${a} + ${b} = ${ans} (cm).`,
        };
      }

      case "g2-math-3": {
        const mode = idx % 4;
        if (mode === 0 || mode === 1) {
          const base = rng() < 0.5 ? 2 : 5;
          const q = rInt(rng, 2, 10);
          const a = base * q;
          return {
            id,
            prompt: `${a} ÷ ${base} = ?`,
            visual: `${a} ÷ ${base}`,
            ...numericOptions(rng, q, 3, 1),
            hint: `${base} nhân mấy bằng ${a}?`,
            explain: `${a} ÷ ${base} = ${q} (vì ${base} × ${q} = ${a}).`,
          };
        }
        if (mode === 2) {
          const base = rng() < 0.5 ? 2 : 5;
          const each = rInt(rng, 2, 9);
          const total = base * each;
          return {
            id,
            prompt: `Có ${total} chiếc kẹo chia đều cho ${base} bạn. Mỗi bạn được mấy chiếc kẹo?`,
            visual: `🍬 ${total} ÷ ${base}`,
            ...numericOptions(rng, each, 3, 1, " chiếc"),
            hint: `Làm phép chia: ${total} ÷ ${base}.`,
            explain: `${total} ÷ ${base} = ${each} (chiếc kẹo).`,
          };
        }
        const calQs = [
          { q: "Một tuần lễ có bao nhiêu ngày?", a: "7 ngày", d: ["5 ngày", "6 ngày", "8 ngày"], e: "Một tuần có 7 ngày từ Thứ Hai đến Chủ Nhật." },
          { q: "Một năm có bao nhiêu tháng?", a: "12 tháng", d: ["10 tháng", "11 tháng", "13 tháng"], e: "Một năm có đúng 12 tháng." },
          { q: "Hôm nay là Thứ Hai, ngày mai là thứ mấy?", a: "Thứ Ba", d: ["Thứ Tư", "Chủ Nhật", "Thứ Năm"], e: "Sau Thứ Hai là Thứ Ba." },
          { q: "Hôm nay là Thứ Sáu, ngày kia là thứ mấy?", a: "Chủ Nhật", d: ["Thứ Bảy", "Thứ Hai", "Thứ Năm"], e: "Thứ Sáu → Thứ Bảy → Chủ Nhật." },
        ];
        const cq = calQs[idx % calQs.length];
        return { id, prompt: cq.q, visual: "📅", ...textOptions(rng, cq.a, cq.d), hint: "Nhẩm lại thứ tự các ngày trong tuần / tháng trong năm.", explain: cq.e };
      }

      case "g2-math-4": {
        const mode = idx % 4;
        if (mode === 0) {
          const a = rInt(rng, 1, 5) * 100;
          const b = rInt(rng, 1, 9 - a / 100) * 100;
          const ans = a + b;
          return {
            id,
            prompt: `${a} + ${b} = ?`,
            visual: `${a} + ${b}`,
            ...numericOptions(rng, ans, 200, 100),
            hint: "Cộng các chữ số hàng trăm rồi giữ hai chữ số 0.",
            explain: `${a} + ${b} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 4, 9) * 100;
          const b = rInt(rng, 1, a / 100 - 1) * 100;
          const ans = a - b;
          return {
            id,
            prompt: `${a} − ${b} = ?`,
            visual: `${a} − ${b}`,
            ...numericOptions(rng, ans, 200, 100),
            hint: "Trừ các chữ số hàng trăm.",
            explain: `${a} − ${b} = ${ans}.`,
          };
        }
        if (mode === 2) {
          const a = rInt(rng, 12, 48);
          const b = rInt(rng, 5, 30);
          const ans = a + b;
          return {
            id,
            prompt: `Bao gạo nặng ${a} kg, thêm ${b} kg nữa. Hỏi nặng tất cả bao nhiêu kg?`,
            visual: `⚖️ ${a} kg + ${b} kg`,
            ...numericOptions(rng, ans, 8, 5, " kg"),
            hint: `Làm phép cộng: ${a} + ${b}.`,
            explain: `${a} + ${b} = ${ans} (kg).`,
          };
        }
        const a = rInt(rng, 20, 60);
        const b = rInt(rng, 5, a - 5);
        const ans = a - b;
        return {
          id,
          prompt: `Thùng nước có ${a} lít, đã dùng hết ${b} lít. Còn lại bao nhiêu lít nước?`,
          visual: `💧 ${a} l − ${b} l`,
          ...numericOptions(rng, ans, 7, 1, " lít"),
          hint: `Làm phép trừ: ${a} − ${b}.`,
          explain: `${a} − ${b} = ${ans} (lít).`,
        };
      }

      case "g3-math-3": {
        const mode = idx % 4;
        if (mode === 0) {
          const s = rInt(rng, 3, 12);
          const ans = s * s;
          return {
            id,
            prompt: `Diện tích hình vuông cạnh ${s} cm là bao nhiêu?`,
            visual: `⬛ cạnh ${s} cm`,
            ...numericOptions(rng, ans, 10, 4, " cm²"),
            hint: "Diện tích hình vuông = cạnh × cạnh.",
            explain: `${s} × ${s} = ${ans} (cm²).`,
          };
        }
        if (mode === 1) {
          const l = rInt(rng, 5, 16);
          const w = rInt(rng, 3, l - 1);
          const ans = l * w;
          return {
            id,
            prompt: `Diện tích hình chữ nhật dài ${l} cm, rộng ${w} cm là:`,
            visual: `▭ ${l} cm × ${w} cm`,
            ...numericOptions(rng, ans, 10, 6, " cm²"),
            hint: "Diện tích = dài × rộng.",
            explain: `${l} × ${w} = ${ans} (cm²).`,
          };
        }
        if (mode === 2) {
          const a = rInt(rng, 1200, 8900);
          let b = rInt(rng, 1200, 8900);
          while (a === b) b = rInt(rng, 1200, 8900);
          const bigger = Math.max(a, b);
          return {
            id,
            prompt: `Số nào lớn hơn giữa ${a} và ${b}?`,
            visual: `${a}  ❓  ${b}`,
            options: [String(a), String(b), "Bằng nhau", "Không rõ"],
            answer: bigger === a ? 0 : 1,
            hint: "So sánh chữ số hàng nghìn trước, nếu bằng nhau so tiếp hàng trăm.",
            explain: `Trong hai số này, ${bigger} lớn hơn.`,
          };
        }
        const a = rInt(rng, 1, 6) * 1000;
        const b = rInt(rng, 1, 3) * 1000 + rInt(rng, 1, 9) * 100;
        const ans = a + b;
        return {
          id,
          prompt: `Tính nhẩm: ${a} + ${b} = ?`,
          visual: `${a} + ${b}`,
          ...numericOptions(rng, ans, 200, 1000),
          hint: "Cộng hàng nghìn và giữ nguyên phần trăm.",
          explain: `${a} + ${b} = ${ans}.`,
        };
      }

      case "g3-math-4": {
        const mode = idx % 4;
        if (mode === 0) {
          const k = rInt(rng, 2, 6);
          const ans = rInt(rng, 4, 15);
          const n = k * ans;
          return {
            id,
            prompt: `Giảm số ${n} đi ${k} lần ta được số nào?`,
            visual: `${n} ÷ ${k} = ?`,
            ...numericOptions(rng, ans, 5, 1),
            hint: "'Giảm đi một số lần' nghĩa là làm phép chia.",
            explain: `${n} ÷ ${k} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const k = rInt(rng, 2, 5);
          const a = rInt(rng, 5, 18);
          const ans = a * k;
          return {
            id,
            prompt: `${name} có ${a} viên bi, anh có số bi gấp ${k} lần ${name}. Anh có mấy viên bi?`,
            visual: `${a} × ${k} = ?`,
            ...numericOptions(rng, ans, 8, 5, " viên"),
            hint: `Làm phép nhân: ${a} × ${k}.`,
            explain: `Anh có: ${a} × ${k} = ${ans} (viên bi).`,
          };
        }
        if (mode === 2) {
          const paid = pick(rng, [10000, 20000, 50000]);
          const cost = rInt(rng, 3, paid / 1000 - 2) * 1000;
          const change = paid - cost;
          return {
            id,
            prompt: `Mua bút hết ${cost.toLocaleString("vi-VN")} đồng, đưa ${paid.toLocaleString("vi-VN")} đồng. Được trả lại bao nhiêu?`,
            visual: `💵 ${paid.toLocaleString("vi-VN")}đ − ${cost.toLocaleString("vi-VN")}đ`,
            ...numericOptions(rng, change, 2000, 1000, " đồng"),
            hint: "Lấy số tiền đã đưa trừ giá món đồ.",
            explain: `${paid.toLocaleString("vi-VN")} − ${cost.toLocaleString("vi-VN")} = ${change.toLocaleString("vi-VN")} (đồng).`,
          };
        }
        const price = rInt(rng, 2, 9) * 1000;
        const qty = rInt(rng, 2, 5);
        const total = price * qty;
        return {
          id,
          prompt: `Một quyển vở giá ${price.toLocaleString("vi-VN")} đồng. Mua ${qty} quyển hết bao nhiêu tiền?`,
          visual: `📓 ${price.toLocaleString("vi-VN")}đ × ${qty}`,
          ...numericOptions(rng, total, 2000, 2000, " đồng"),
          hint: `Nhân giá 1 quyển với ${qty}.`,
          explain: `${price.toLocaleString("vi-VN")} × ${qty} = ${total.toLocaleString("vi-VN")} (đồng).`,
        };
      }

      case "g4-math-3": {
        const mode = idx % 4;
        if (mode === 0) {
          const a = rInt(rng, 12, 48);
          const b = rInt(rng, 4, 9);
          const ans = a * b;
          return {
            id,
            prompt: `Tính: ${a} × ${b} = ?`,
            visual: `${a} × ${b}`,
            ...numericOptions(rng, ans, 12, 20),
            hint: `Tách ${a} thành chục và đơn vị để nhân.`,
            explain: `${a} × ${b} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 11, 29);
          const b = 10;
          const ans = a * 100;
          return {
            id,
            prompt: `Tính nhẩm: ${a} × 100 = ?`,
            visual: `${a} × 100`,
            ...numericOptions(rng, ans, 100, 100),
            hint: "Nhân với 100 chỉ cần viết thêm hai chữ số 0 vào bên phải.",
            explain: `${a} × 100 = ${ans}.`,
          };
        }
        if (mode === 2) {
          const b = rInt(rng, 4, 9);
          const q = rInt(rng, 12, 35);
          const a = b * q;
          return {
            id,
            prompt: `Tính: ${a} ÷ ${b} = ?`,
            visual: `${a} ÷ ${b}`,
            ...numericOptions(rng, q, 6, 5),
            hint: `Lấy từng chữ số từ trái sang phải chia cho ${b}.`,
            explain: `${a} ÷ ${b} = ${q}.`,
          };
        }
        const b = rInt(rng, 3, 8);
        const q = rInt(rng, 4, 15);
        const rem = rInt(rng, 1, b - 1);
        const a = b * q + rem;
        return {
          id,
          prompt: `Số dư của phép chia ${a} ÷ ${b} là bao nhiêu?`,
          visual: `${a} ÷ ${b} (dư ?)`,
          ...numericOptions(rng, rem, 2, 0),
          hint: `Số dư luôn bé hơn số chia ${b}.`,
          explain: `${a} = ${b} × ${q} + ${rem}, nên số dư là ${rem}.`,
        };
      }

      case "g4-math-4": {
        const mode = idx % 4;
        if (mode === 0) {
          const angles = [
            { q: "Góc 90° gọi là góc gì?", a: "Góc vuông", d: ["Góc nhọn", "Góc tù", "Góc bẹt"], e: "Góc có số đo đúng 90° là góc vuông." },
            { q: "Góc bé hơn góc vuông (dưới 90°) gọi là góc gì?", a: "Góc nhọn", d: ["Góc vuông", "Góc tù", "Góc bẹt"], e: "Góc nhọn có số đo lớn hơn 0° và bé hơn 90°." },
            { q: "Góc lớn hơn 90° và bé hơn 180° là góc gì?", a: "Góc tù", d: ["Góc nhọn", "Góc vuông", "Góc bẹt"], e: "Góc tù lớn hơn góc vuông nhưng bé hơn góc bẹt." },
            { q: "Góc 180° gọi là góc gì?", a: "Góc bẹt", d: ["Góc vuông", "Góc nhọn", "Góc tù"], e: "Góc bẹt bằng 2 lần góc vuông (180°)." },
          ];
          const ag = angles[idx % angles.length];
          return { id, prompt: ag.q, visual: "🧭📐", ...textOptions(rng, ag.a, ag.d), hint: "So sánh với góc vuông (90°).", explain: ag.e };
        }
        if (mode === 1) {
          const m2 = rInt(rng, 2, 9);
          const ans = m2 * 100;
          return {
            id,
            prompt: `${m2} m² bằng bao nhiêu dm²?`,
            visual: "1 m² = 100 dm²",
            ...numericOptions(rng, ans, 50, 100, " dm²"),
            hint: "Mỗi đơn vị diện tích liền kề hơn kém nhau 100 lần.",
            explain: `${m2} m² = ${ans} dm².`,
          };
        }
        if (mode === 2) {
          const min = rInt(rng, 2, 6);
          const ans = min * 60;
          return {
            id,
            prompt: `${min} phút bằng bao nhiêu giây?`,
            visual: `⏱️ ${min} phút = ? giây`,
            ...numericOptions(rng, ans, 30, 60, " giây"),
            hint: "1 phút = 60 giây.",
            explain: `${min} × 60 = ${ans} (giây).`,
          };
        }
        const big = rInt(rng, 14, 30);
        const small = rInt(rng, 5, big - 4);
        const sum = big + small;
        const diff = big - small;
        return {
          id,
          prompt: `Tổng hai số là ${sum}, hiệu hai số là ${diff}. Số lớn là bao nhiêu?`,
          visual: `Tổng = ${sum} · Hiệu = ${diff}`,
          ...numericOptions(rng, big, 4, 1),
          hint: "Số lớn = (Tổng + Hiệu) ÷ 2.",
          explain: `(${sum} + ${diff}) ÷ 2 = ${big}.`,
        };
      }

      case "g5-math-3": {
        const mode = idx % 4;
        if (mode === 0) {
          const a = rInt(rng, 12, 98) / 10;
          const mult = pick(rng, [10, 100]);
          const ans = Number((a * mult).toFixed(2));
          return {
            id,
            prompt: `Tính nhẩm: ${String(a).replace(".", ",")} × ${mult} = ?`,
            visual: `${String(a).replace(".", ",")} × ${mult}`,
            ...numericOptions(rng, ans, mult === 10 ? 10 : 50, 1),
            hint: `Dịch dấu phẩy sang phải ${mult === 10 ? 1 : 2} chữ số.`,
            explain: `${String(a).replace(".", ",")} × ${mult} = ${ans}.`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 15, 95);
          const div = pick(rng, [10, 100]);
          const ans = Number((a / div).toFixed(2));
          return {
            id,
            prompt: `Tính nhẩm: ${a} ÷ ${div} = ?`,
            visual: `${a} ÷ ${div}`,
            ...decimalOptions(rng, ans, 2, div === 10 ? 0.5 : 0.1),
            hint: `Dịch dấu phẩy sang trái ${div === 10 ? 1 : 2} chữ số.`,
            explain: `${a} ÷ ${div} = ${String(ans).replace(".", ",")}.`,
          };
        }
        if (mode === 2) {
          const km = rInt(rng, 1, 7);
          const m = rInt(rng, 1, 9) * 100;
          const ans = Number((km + m / 1000).toFixed(1));
          return {
            id,
            prompt: `Viết ${km} km ${m} m dưới dạng số thập phân (đơn vị km):`,
            visual: "1 km = 1 000 m",
            ...decimalOptions(rng, ans, 1, 0.2, " km"),
            hint: `${m} m = ${(m / 1000).toFixed(1).replace(".", ",")} km.`,
            explain: `${km} km ${m} m = ${String(ans).replace(".", ",")} km.`,
          };
        }
        const tan = rInt(rng, 1, 6);
        const kg = rInt(rng, 1, 9) * 100;
        const ans = Number((tan + kg / 1000).toFixed(1));
        return {
          id,
          prompt: `Viết ${tan} tấn ${kg} kg dưới dạng số thập phân (đơn vị tấn):`,
          visual: "1 tấn = 1 000 kg",
          ...decimalOptions(rng, ans, 1, 0.2, " tấn"),
          hint: `${kg} kg = ${(kg / 1000).toFixed(1).replace(".", ",")} tấn.`,
          explain: `${tan} tấn ${kg} kg = ${String(ans).replace(".", ",")} tấn.`,
        };
      }

      case "g5-math-4": {
        const mode = idx % 4;
        if (mode === 0) {
          const a = rInt(rng, 3, 9);
          const b = rInt(rng, 2, 7);
          const c = rInt(rng, 2, 6);
          const vol = a * b * c;
          return {
            id,
            prompt: `Hình hộp chữ nhật dài ${a} cm, rộng ${b} cm, cao ${c} cm. Thể tích là:`,
            visual: `📦 ${a} × ${b} × ${c}`,
            ...numericOptions(rng, vol, 18, 8, " cm³"),
            hint: "V = dài × rộng × cao.",
            explain: `${a} × ${b} × ${c} = ${vol} (cm³).`,
          };
        }
        if (mode === 1) {
          const a = rInt(rng, 4, 10);
          const b = rInt(rng, 2, 8);
          const h = rInt(rng, 2, 6);
          const sxq = (a + b) * 2 * h;
          return {
            id,
            prompt: `Hình hộp chữ nhật dài ${a} cm, rộng ${b} cm, cao ${h} cm có diện tích xung quanh là:`,
            visual: `Sxq = chu vi đáy × cao`,
            ...numericOptions(rng, sxq, 16, 16, " cm²"),
            hint: "Sxq = (dài + rộng) × 2 × cao.",
            explain: `(${a} + ${b}) × 2 × ${h} = ${sxq} (cm²).`,
          };
        }
        if (mode === 2) {
          const ratio = rInt(rng, 2, 4);
          const part = rInt(rng, 5, 16);
          const sum = part * (1 + ratio);
          return {
            id,
            prompt: `Tổng hai số là ${sum}, số lớn gấp ${ratio} lần số bé. Số bé là:`,
            visual: `Tổng = ${sum} · Tỉ số 1 : ${ratio}`,
            ...numericOptions(rng, part, 4, 2),
            hint: `Tổng số phần bằng nhau: 1 + ${ratio} = ${1 + ratio}.`,
            explain: `Số bé = ${sum} ÷ ${1 + ratio} = ${part}.`,
          };
        }
        const v = rInt(rng, 3, 7) * 10;
        const t = rInt(rng, 2, 5);
        const s = v * t;
        return {
          id,
          prompt: `Một xe đi quãng đường ${s} km với vận tốc ${v} km/giờ. Thời gian đi là bao lâu?`,
          visual: `t = s ÷ v`,
          ...numericOptions(rng, t, 2, 1, " giờ"),
          hint: "Thời gian = quãng đường ÷ vận tốc.",
          explain: `${s} ÷ ${v} = ${t} (giờ).`,
        };
      }

      case "g5-math-2":
      default: {
        const mode = idx % 5;
        if (mode === 0) {
          const b = rInt(rng, 4, 24);
          const h = rInt(rng, 3, 14) * 2;
          const area = (b * h) / 2;
          return {
            id,
            prompt: `Hình tam giác có đáy ${b} cm, chiều cao ${h} cm. Diện tích là:`,
            visual: `🔺 đáy ${b} cm · cao ${h} cm`,
            ...numericOptions(rng, area, 12, 5, " cm²"),
            hint: "S = (đáy × chiều cao) ÷ 2.",
            explain: `(${b} × ${h}) ÷ 2 = ${area} (cm²).`,
          };
        }
        if (mode === 1) {
          const v = rInt(rng, 3, 9) * 10;
          const t = rInt(rng, 2, 6);
          const s = v * t;
          return {
            id,
            prompt: `Một ô tô đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường đi được là:`,
            visual: `s = v × t`,
            ...numericOptions(rng, s, 20, 20, " km"),
            hint: "Quãng đường = vận tốc × thời gian.",
            explain: `${v} × ${t} = ${s} (km).`,
          };
        }
        if (mode === 2) {
          const d = rInt(rng, 2, 16);
          const c = Number((d * 3.14).toFixed(2));
          return {
            id,
            prompt: `Hình tròn có đường kính ${d} cm thì chu vi là: (lấy π = 3,14)`,
            visual: `⚪ d = ${d} cm`,
            ...decimalOptions(rng, c, 2, 3.14, " cm"),
            hint: "Chu vi hình tròn = đường kính × 3,14.",
            explain: `${d} × 3,14 = ${c.toFixed(2).replace(/\.?0+$/, "").replace(".", ",")} (cm).`,
          };
        }
        if (mode === 3) {
          const edge = rInt(rng, 2, 7);
          const vol = edge * edge * edge;
          return {
            id,
            prompt: `Thể tích hình lập phương cạnh ${edge} cm là:`,
            visual: `🧊 cạnh ${edge} cm`,
            ...numericOptions(rng, vol, 12, 4, " cm³"),
            hint: "V = cạnh × cạnh × cạnh.",
            explain: `${edge} × ${edge} × ${edge} = ${vol} (cm³).`,
          };
        }
        const hr = rInt(rng, 1, 4);
        const min = pick(rng, [15, 30, 45]);
        const ans = Number((hr + min / 60).toFixed(2));
        return {
          id,
          prompt: `${hr} giờ ${min} phút viết dưới dạng giờ thập phân là:`,
          visual: `${hr}h${min}p = ? giờ`,
          ...decimalOptions(rng, ans, 2, 0.25, " giờ"),
          hint: `Đổi ${min} phút = ${min} ÷ 60 giờ.`,
          explain: `${hr} + ${(min / 60).toFixed(2).replace(".", ",")} = ${String(ans).replace(".", ",")} (giờ).`,
        };
      }
    }
  }

  // ---------- ENGLISH POOLS PER LESSON (30+ unique questions each) ----------
  const ENG_POOLS = {
    "g1-eng-1": [
      { en: "Cat", vi: "Con mèo", icon: "🐱" }, { en: "Dog", vi: "Con chó", icon: "🐶" },
      { en: "Bird", vi: "Con chim", icon: "🐦" }, { en: "Fish", vi: "Con cá", icon: "🐟" },
      { en: "Duck", vi: "Con vịt", icon: "🦆" }, { en: "Rabbit", vi: "Con thỏ", icon: "🐰" },
      { en: "Bear", vi: "Con gấu", icon: "🐻" }, { en: "Elephant", vi: "Con voi", icon: "🐘" },
      { en: "Lion", vi: "Sư tử", icon: "🦁" }, { en: "Monkey", vi: "Con khỉ", icon: "🐒" },
      { en: "Red", vi: "Màu đỏ", icon: "🔴" }, { en: "Blue", vi: "Màu xanh dương", icon: "🔵" },
      { en: "Green", vi: "Màu xanh lá", icon: "🟢" }, { en: "Yellow", vi: "Màu vàng", icon: "🟡" },
      { en: "Orange", vi: "Màu cam", icon: "🟠" }, { en: "Pink", vi: "Màu hồng", icon: "🩷" },
      { en: "Purple", vi: "Màu tím", icon: "🟣" }, { en: "Black", vi: "Màu đen", icon: "⚫" },
      { en: "White", vi: "Màu trắng", icon: "⚪" }, { en: "Brown", vi: "Màu nâu", icon: "🟤" },
    ],
    "g1-eng-2": [
      { en: "One", vi: "Số 1", icon: "1️⃣" }, { en: "Two", vi: "Số 2", icon: "2️⃣" },
      { en: "Three", vi: "Số 3", icon: "3️⃣" }, { en: "Four", vi: "Số 4", icon: "4️⃣" },
      { en: "Five", vi: "Số 5", icon: "5️⃣" }, { en: "Six", vi: "Số 6", icon: "6️⃣" },
      { en: "Seven", vi: "Số 7", icon: "7️⃣" }, { en: "Eight", vi: "Số 8", icon: "8️⃣" },
      { en: "Nine", vi: "Số 9", icon: "9️⃣" }, { en: "Ten", vi: "Số 10", icon: "🔟" },
      { en: "Hello", vi: "Xin chào", icon: "👋" }, { en: "Goodbye", vi: "Tạm biệt", icon: "🙋" },
      { en: "Good morning", vi: "Chào buổi sáng", icon: "🌅" }, { en: "Good afternoon", vi: "Chào buổi chiều", icon: "☀️" },
      { en: "Good night", vi: "Chúc ngủ ngon", icon: "🌙" }, { en: "Thank you", vi: "Cảm ơn bạn", icon: "🙏" },
      { en: "Sorry", vi: "Xin lỗi", icon: "🥺" }, { en: "Please", vi: "Làm ơn", icon: "✨" },
    ],
    "g2-eng-1": [
      { en: "Mother", vi: "Mẹ", icon: "👩" }, { en: "Father", vi: "Bố", icon: "👨" },
      { en: "Sister", vi: "Chị / Em gái", icon: "👧" }, { en: "Brother", vi: "Anh / Em trai", icon: "👦" },
      { en: "Grandmother", vi: "Bà", icon: "👵" }, { en: "Grandfather", vi: "Ông", icon: "👴" },
      { en: "Baby", vi: "Em bé", icon: "👶" }, { en: "Family", vi: "Gia đình", icon: "👨‍👩‍👧‍👦" },
      { en: "Ball", vi: "Quả bóng", icon: "⚽" }, { en: "Doll", vi: "Búp bê", icon: "🪆" },
      { en: "Kite", vi: "Con diều", icon: "🪁" }, { en: "Teddy bear", vi: "Gấu bông", icon: "🧸" },
      { en: "Car", vi: "Ô tô đồ chơi", icon: "🚗" }, { en: "Bike", vi: "Xe đạp", icon: "🚲" },
      { en: "Train", vi: "Tàu hỏa", icon: "🚆" }, { en: "Robot", vi: "Người máy", icon: "🤖" },
    ],
    "g2-eng-2": [
      { en: "Book", vi: "Quyển sách", icon: "📚" }, { en: "Pen", vi: "Bút mực", icon: "🖊️" },
      { en: "Pencil", vi: "Bút chì", icon: "✏️" }, { en: "Ruler", vi: "Thước kẻ", icon: "📏" },
      { en: "Eraser", vi: "Cục tẩy", icon: "🧼" }, { en: "School bag", vi: "Cặp sách", icon: "🎒" },
      { en: "Desk", vi: "Bàn học", icon: "🪑" }, { en: "Board", vi: "Cái bảng", icon: "🟩" },
      { en: "Milk", vi: "Sữa", icon: "🥛" }, { en: "Bread", vi: "Bánh mì", icon: "🍞" },
      { en: "Egg", vi: "Quả trứng", icon: "🥚" }, { en: "Rice", vi: "Cơm", icon: "🍚" },
      { en: "Apple", vi: "Quả táo", icon: "🍎" }, { en: "Banana", vi: "Quả chuối", icon: "🍌" },
      { en: "Ice cream", vi: "Kem", icon: "🍦" }, { en: "Juice", vi: "Nước ép", icon: "🧃" },
    ],
    "g3-eng-1": [
      { en: "Swimming", vi: "Bơi lội", icon: "🏊" }, { en: "Running", vi: "Chạy bộ", icon: "🏃" },
      { en: "Singing", vi: "Ca hát", icon: "🎤" }, { en: "Dancing", vi: "Nhảy múa", icon: "💃" },
      { en: "Drawing", vi: "Vẽ tranh", icon: "🎨" }, { en: "Reading", vi: "Đọc sách", icon: "📖" },
      { en: "Cooking", vi: "Nấu ăn", icon: "🍳" }, { en: "Playing football", vi: "Chơi bóng đá", icon: "⚽" },
      { en: "Cycling", vi: "Đạp xe", icon: "🚴" }, { en: "Listening to music", vi: "Nghe nhạc", icon: "🎵" },
      { en: "Playing chess", vi: "Chơi cờ", icon: "♟️" }, { en: "Watching TV", vi: "Xem ti vi", icon: "📺" },
      { en: "Jumping", vi: "Nhảy", icon: "🤸" }, { en: "Writing", vi: "Viết bài", icon: "✍️" },
    ],
    "g3-eng-2": [
      { en: "Sunny", vi: "Trời nắng", icon: "☀️" }, { en: "Rainy", vi: "Trời mưa", icon: "🌧️" },
      { en: "Cloudy", vi: "Nhiều mây", icon: "☁️" }, { en: "Windy", vi: "Có gió", icon: "💨" },
      { en: "Snowy", vi: "Có tuyết", icon: "❄️" }, { en: "Hot", vi: "Nóng", icon: "🔥" },
      { en: "Cold", vi: "Lạnh", icon: "🥶" }, { en: "Warm", vi: "Ấm áp", icon: "🌤️" },
      { en: "Monday", vi: "Thứ Hai", icon: "📅" }, { en: "Tuesday", vi: "Thứ Ba", icon: "📅" },
      { en: "Wednesday", vi: "Thứ Tư", icon: "📅" }, { en: "Thursday", vi: "Thứ Năm", icon: "📅" },
      { en: "Friday", vi: "Thứ Sáu", icon: "📅" }, { en: "Saturday", vi: "Thứ Bảy", icon: "🎉" },
      { en: "Sunday", vi: "Chủ Nhật", icon: "🌈" },
    ],
    "g4-eng-1": [
      { en: "Maths", vi: "Môn Toán", icon: "🔢" }, { en: "English", vi: "Môn Tiếng Anh", icon: "🔤" },
      { en: "Science", vi: "Môn Khoa học", icon: "🔬" }, { en: "Music", vi: "Môn Âm nhạc", icon: "🎵" },
      { en: "Art", vi: "Môn Mỹ thuật", icon: "🎨" }, { en: "History", vi: "Lịch sử", icon: "🏛️" },
      { en: "Geography", vi: "Địa lý", icon: "🗺️" }, { en: "PE", vi: "Thể dục", icon: "🏃" },
      { en: "Library", vi: "Thư viện", icon: "📖" }, { en: "Playground", vi: "Sân chơi", icon: "🛝" },
      { en: "Classroom", vi: "Lớp học", icon: "🏫" }, { en: "Canteen", vi: "Nhà ăn", icon: "🍽️" },
      { en: "Seven o'clock", vi: "7 giờ đúng", icon: "🕖" }, { en: "Half past eight", vi: "8 giờ 30", icon: "🕣" },
      { en: "Nine fifteen", vi: "9 giờ 15", icon: "🕘" },
    ],
    "g4-eng-2": [
      { en: "Vietnam", vi: "Việt Nam", icon: "🇻🇳" }, { en: "Japan", vi: "Nhật Bản", icon: "🇯🇵" },
      { en: "England", vi: "Nước Anh", icon: "🇬🇧" }, { en: "America", vi: "Nước Mỹ", icon: "🇺🇸" },
      { en: "Australia", vi: "Nước Úc", icon: "🇦🇺" }, { en: "Korea", vi: "Hàn Quốc", icon: "🇰🇷" },
      { en: "Thailand", vi: "Thái Lan", icon: "🇹🇭" }, { en: "France", vi: "Nước Pháp", icon: "🇫🇷" },
      { en: "Painting", vi: "Đang vẽ tranh", icon: "🎨" }, { en: "Cooking dinner", vi: "Đang nấu bữa tối", icon: "🍲" },
      { en: "Playing badminton", vi: "Đang chơi cầu lông", icon: "🏸" }, { en: "Doing homework", vi: "Đang làm bài tập", icon: "📝" },
      { en: "Speaking English", vi: "Đang nói tiếng Anh", icon: "🗣️" }, { en: "Riding a bike", vi: "Đang đạp xe", icon: "🚲" },
    ],
    "g5-eng-1": [
      { en: "Went", vi: "Đã đi (quá khứ của go)", icon: "🚶" }, { en: "Saw", vi: "Đã thấy (quá khứ của see)", icon: "👀" },
      { en: "Ate", vi: "Đã ăn (quá khứ của eat)", icon: "🍜" }, { en: "Drank", vi: "Đã uống (quá khứ của drink)", icon: "🥤" },
      { en: "Bought", vi: "Đã mua (quá khứ của buy)", icon: "🛍️" }, { en: "Visited", vi: "Đã tham quan", icon: "🏛️" },
      { en: "Played", vi: "Đã chơi", icon: "🎮" }, { en: "Watched", vi: "Đã xem", icon: "📺" },
      { en: "By plane", vi: "Bằng máy bay", icon: "✈️" }, { en: "By train", vi: "Bằng tàu hỏa", icon: "🚆" },
      { en: "By bus", vi: "Bằng xe buýt", icon: "🚌" }, { en: "By boat", vi: "Bằng thuyền", icon: "⛵" },
      { en: "Delicious", vi: "Rất ngon", icon: "😋" }, { en: "Exciting", vi: "Thú vị, hào hứng", icon: "🤩" },
      { en: "Beach", vi: "Bãi biển", icon: "🏖️" }, { en: "Mountain", vi: "Ngọn núi", icon: "⛰️" },
    ],
    "g5-eng-2": [
      { en: "Doctor", vi: "Bác sĩ", icon: "👨‍⚕️" }, { en: "Teacher", vi: "Giáo viên", icon: "👩‍🏫" },
      { en: "Engineer", vi: "Kỹ sư", icon: "👷" }, { en: "Pilot", vi: "Phi công", icon: "🧑‍✈️" },
      { en: "Farmer", vi: "Nông dân", icon: "🧑‍🌾" }, { en: "Artist", vi: "Họa sĩ", icon: "🧑‍🎨" },
      { en: "Singer", vi: "Ca sĩ", icon: "🧑‍🎤" }, { en: "Chef", vi: "Đầu bếp", icon: "🧑‍🍳" },
      { en: "Dentist", vi: "Nha sĩ", icon: "🦷" }, { en: "Firefighter", vi: "Lính cứu hỏa", icon: "🧑‍🚒" },
      { en: "Future", vi: "Tương lai", icon: "🔮" }, { en: "Tomorrow", vi: "Ngày mai", icon: "🌅" },
      { en: "Next week", vi: "Tuần tới", icon: "📅" }, { en: "Careful", vi: "Cẩn thận", icon: "⚠️" },
      { en: "Healthy", vi: "Khỏe mạnh", icon: "💪" },
    ],

    // ---- EXTRA ENGLISH POOLS (2 new lessons per grade) ----
    "g1-eng-3": [
      { en: "Head", vi: "Cái đầu", icon: "🙂" }, { en: "Eye", vi: "Con mắt", icon: "👁️" },
      { en: "Ear", vi: "Cái tai", icon: "👂" }, { en: "Nose", vi: "Cái mũi", icon: "👃" },
      { en: "Mouth", vi: "Cái miệng", icon: "👄" }, { en: "Hand", vi: "Bàn tay", icon: "✋" },
      { en: "Foot", vi: "Bàn chân", icon: "🦶" }, { en: "Arm", vi: "Cánh tay", icon: "💪" },
      { en: "Leg", vi: "Cẳng chân", icon: "🦵" }, { en: "Hair", vi: "Mái tóc", icon: "💇" },
      { en: "Chair", vi: "Cái ghế", icon: "🪑" }, { en: "Door", vi: "Cửa ra vào", icon: "🚪" },
      { en: "Window", vi: "Cửa sổ", icon: "🪟" }, { en: "Clock", vi: "Đồng hồ", icon: "🕰️" },
    ],
    "g1-eng-4": [
      { en: "Apple", vi: "Quả táo", icon: "🍎" }, { en: "Banana", vi: "Quả chuối", icon: "🍌" },
      { en: "Orange", vi: "Quả cam", icon: "🍊" }, { en: "Grape", vi: "Quả nho", icon: "🍇" },
      { en: "Mango", vi: "Quả xoài", icon: "🥭" }, { en: "Strawberry", vi: "Quả dâu tây", icon: "🍓" },
      { en: "Watermelon", vi: "Quả dưa hấu", icon: "🍉" }, { en: "Sun", vi: "Mặt trời", icon: "☀️" },
      { en: "Moon", vi: "Mặt trăng", icon: "🌙" }, { en: "Star", vi: "Ngôi sao", icon: "⭐" },
      { en: "Tree", vi: "Cái cây", icon: "🌳" }, { en: "Flower", vi: "Bông hoa", icon: "🌸" },
      { en: "Cloud", vi: "Đám mây", icon: "☁️" }, { en: "Rainbow", vi: "Cầu vồng", icon: "🌈" },
    ],
    "g2-eng-3": [
      { en: "Shirt", vi: "Áo sơ mi", icon: "👕" }, { en: "Dress", vi: "Cái váy", icon: "👗" },
      { en: "Hat", vi: "Cái mũ", icon: "🧢" }, { en: "Shoes", vi: "Đôi giày", icon: "👟" },
      { en: "Socks", vi: "Đôi tất", icon: "🧦" }, { en: "Jacket", vi: "Áo khoác", icon: "🧥" },
      { en: "Glasses", vi: "Cặp kính", icon: "👓" }, { en: "Scarf", vi: "Khăn quàng", icon: "🧣" },
      { en: "Circle", vi: "Hình tròn", icon: "⚪" }, { en: "Square", vi: "Hình vuông", icon: "⬜" },
      { en: "Triangle", vi: "Hình tam giác", icon: "🔺" }, { en: "Heart", vi: "Hình trái tim", icon: "❤️" },
      { en: "Rectangle", vi: "Hình chữ nhật", icon: "▭" }, { en: "Star shape", vi: "Hình ngôi sao", icon: "⭐" },
    ],
    "g2-eng-4": [
      { en: "Puppy", vi: "Chó con", icon: "🐶" }, { en: "Kitten", vi: "Mèo con", icon: "🐱" },
      { en: "Turtle", vi: "Con rùa", icon: "🐢" }, { en: "Parrot", vi: "Con vẹt", icon: "🦜" },
      { en: "Hamster", vi: "Chuột hamster", icon: "🐹" }, { en: "Goldfish", vi: "Cá vàng", icon: "🐠" },
      { en: "Bedroom", vi: "Phòng ngủ", icon: "🛏️" }, { en: "Kitchen", vi: "Nhà bếp", icon: "🍳" },
      { en: "Bathroom", vi: "Phòng tắm", icon: "🚿" }, { en: "Living room", vi: "Phòng khách", icon: "🛋️" },
      { en: "Garden", vi: "Khu vườn", icon: "🌻" }, { en: "House", vi: "Ngôi nhà", icon: "🏠" },
      { en: "Lamp", vi: "Cái đèn", icon: "💡" }, { en: "Sofa", vi: "Ghế sofa", icon: "🛋️" },
    ],
    "g3-eng-3": [
      { en: "Doctor", vi: "Bác sĩ", icon: "👨‍⚕️" }, { en: "Nurse", vi: "Y tá", icon: "👩‍⚕️" },
      { en: "Driver", vi: "Tài xế", icon: "🧑‍✈️" }, { en: "Police officer", vi: "Cảnh sát", icon: "👮" },
      { en: "Baker", vi: "Thợ làm bánh", icon: "🧑‍🍳" }, { en: "Student", vi: "Học sinh", icon: "🧑‍🎓" },
      { en: "Park", vi: "Công viên", icon: "🏞️" }, { en: "Hospital", vi: "Bệnh viện", icon: "🏥" },
      { en: "Supermarket", vi: "Siêu thị", icon: "🛒" }, { en: "Zoo", vi: "Sở thú", icon: "🦁" },
      { en: "Cinema", vi: "Rạp chiếu phim", icon: "🎬" }, { en: "Post office", vi: "Bưu điện", icon: "📮" },
      { en: "Bookshop", vi: "Hiệu sách", icon: "📚" }, { en: "Bank", vi: "Ngân hàng", icon: "🏦" },
    ],
    "g3-eng-4": [
      { en: "Eleven", vi: "Số 11", icon: "1️⃣1️⃣" }, { en: "Twelve", vi: "Số 12", icon: "1️⃣2️⃣" },
      { en: "Fifteen", vi: "Số 15", icon: "1️⃣5️⃣" }, { en: "Twenty", vi: "Số 20", icon: "2️⃣0️⃣" },
      { en: "Thirty", vi: "Số 30", icon: "3️⃣0️⃣" }, { en: "Forty", vi: "Số 40", icon: "4️⃣0️⃣" },
      { en: "Fifty", vi: "Số 50", icon: "5️⃣0️⃣" }, { en: "Eighty", vi: "Số 80", icon: "8️⃣0️⃣" },
      { en: "One hundred", vi: "Số 100", icon: "💯" }, { en: "Spring", vi: "Mùa xuân", icon: "🌸" },
      { en: "Summer", vi: "Mùa hè", icon: "☀️" }, { en: "Autumn", vi: "Mùa thu", icon: "🍂" },
      { en: "Winter", vi: "Mùa đông", icon: "❄️" }, { en: "Season", vi: "Mùa trong năm", icon: "🗓️" },
    ],
    "g4-eng-3": [
      { en: "Get up", vi: "Thức dậy", icon: "⏰" }, { en: "Brush teeth", vi: "Đánh răng", icon: "🪥" },
      { en: "Have breakfast", vi: "Ăn sáng", icon: "🍳" }, { en: "Go to school", vi: "Đi học", icon: "🚌" },
      { en: "Have lunch", vi: "Ăn trưa", icon: "🍱" }, { en: "Go to bed", vi: "Đi ngủ", icon: "🛏️" },
      { en: "Tall", vi: "Cao", icon: "🦒" }, { en: "Short", vi: "Thấp / Ngắn", icon: "📏" },
      { en: "Fast", vi: "Nhanh", icon: "⚡" }, { en: "Slow", vi: "Chậm", icon: "🐢" },
      { en: "Happy", vi: "Vui vẻ", icon: "😊" }, { en: "Strong", vi: "Khỏe mạnh", icon: "💪" },
      { en: "Kind", vi: "Tốt bụng", icon: "💖" }, { en: "Clever", vi: "Thông minh", icon: "🧠" },
    ],
    "g4-eng-4": [
      { en: "Giraffe", vi: "Hươu cao cổ", icon: "🦒" }, { en: "Crocodile", vi: "Cá sấu", icon: "🐊" },
      { en: "Zebra", vi: "Ngựa vằn", icon: "🦓" }, { en: "Penguin", vi: "Chim cánh cụt", icon: "🐧" },
      { en: "Kangaroo", vi: "Chuột túi", icon: "🦘" }, { en: "Whale", vi: "Cá voi", icon: "🐋" },
      { en: "Tiger", vi: "Con hổ", icon: "🐯" }, { en: "Bigger", vi: "To hơn", icon: "🐘" },
      { en: "Taller", vi: "Cao hơn", icon: "📈" }, { en: "Faster", vi: "Nhanh hơn", icon: "🐆" },
      { en: "Smaller", vi: "Nhỏ hơn", icon: "🐜" }, { en: "Jungle", vi: "Rừng rậm", icon: "🌴" },
      { en: "Ocean", vi: "Đại dương", icon: "🌊" }, { en: "Desert", vi: "Sa mạc", icon: "🏜️" },
    ],
    "g5-eng-3": [
      { en: "Headache", vi: "Đau đầu", icon: "🤕" }, { en: "Toothache", vi: "Đau răng", icon: "🦷" },
      { en: "Fever", vi: "Bị sốt", icon: "🌡️" }, { en: "Cough", vi: "Bị ho", icon: "🤧" },
      { en: "Stomachache", vi: "Đau bụng", icon: "😣" }, { en: "Medicine", vi: "Thuốc uống", icon: "💊" },
      { en: "Exercise", vi: "Tập thể dục", icon: "🏃" }, { en: "Vegetables", vi: "Rau xanh", icon: "🥦" },
      { en: "Sleep early", vi: "Đi ngủ sớm", icon: "😴" }, { en: "Drink water", vi: "Uống nước", icon: "💧" },
      { en: "Wash hands", vi: "Rửa tay", icon: "🧼" }, { en: "Clean", vi: "Sạch sẽ", icon: "✨" },
      { en: "Tired", vi: "Mệt mỏi", icon: "🥱" }, { en: "Rest", vi: "Nghỉ ngơi", icon: "🛋️" },
    ],
    "g5-eng-4": [
      { en: "Festival", vi: "Lễ hội", icon: "🎉" }, { en: "Firework", vi: "Pháo hoa", icon: "🎆" },
      { en: "Present", vi: "Món quà", icon: "🎁" }, { en: "Lantern", vi: "Đèn lồng", icon: "🏮" },
      { en: "Ticket", vi: "Vé tàu / máy bay", icon: "🎫" }, { en: "Passport", vi: "Hộ chiếu", icon: "📘" },
      { en: "Suitcase", vi: "Va-li", icon: "🧳" }, { en: "Airport", vi: "Sân bay", icon: "🛫" },
      { en: "Next to", vi: "Bên cạnh", icon: "➡️" }, { en: "Opposite", vi: "Đối diện", icon: "↔️" },
      { en: "Between", vi: "Ở giữa", icon: "⏺️" }, { en: "Behind", vi: "Phía sau", icon: "🔙" },
      { en: "In front of", vi: "Phía trước", icon: "🔜" }, { en: "Bridge", vi: "Cây cầu", icon: "🌉" },
    ],
  };

  function makeEnglishQuestion(lessonId, idx, rng) {
    const pool = ENG_POOLS[lessonId] || ENG_POOLS["g1-eng-1"];
    const item = pool[idx % pool.length];
    const others = pool.filter((p) => p.en !== item.en);
    const mode = idx % 3;
    const id = `${lessonId}-gen-${idx + 1}`;

    if (mode === 0) {
      // Vietnamese meaning -> pick English word
      return {
        id,
        prompt: `Từ tiếng Anh nào có nghĩa là '${item.vi}'?`,
        visual: item.icon,
        speakText: item.en,
        ...textOptions(rng, item.en, others.map((o) => o.en)),
        hint: "Bấm nút 'Nghe đọc' để nghe phát âm gợi ý nhé!",
        explain: `${item.en} = ${item.vi}.`,
      };
    }
    if (mode === 1) {
      // Listen and pick Vietnamese meaning
      return {
        id,
        prompt: "Nghe phát âm và chọn nghĩa đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: item.en,
        ...textOptions(rng, `${item.vi} ${item.icon}`, others.map((o) => `${o.vi} ${o.icon}`)),
        hint: "Bấm nút loa để nghe lại chậm rãi nhé!",
        explain: `Từ vừa đọc là '${item.en}' — nghĩa là ${item.vi}.`,
      };
    }
    // English word -> pick Vietnamese meaning
    return {
      id,
      prompt: `'${item.en}' có nghĩa là gì?`,
      visual: item.icon,
      speakText: item.en,
      ...textOptions(rng, item.vi, others.map((o) => o.vi)),
      hint: "Nhìn biểu tượng gợi ý và nghe cách đọc nhé!",
      explain: `${item.en} = ${item.vi}.`,
    };
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  const _qCache = new Map();

  const STAGE_TAGS = [
    { label: "Luyện tập", icon: "✏️" },
    { label: "Tăng tốc", icon: "⚡" },
    { label: "Ôn tập", icon: "📘" },
    { label: "Thử thách", icon: "🎯" },
    { label: "Phản xạ nhanh", icon: "🚀" },
    { label: "Củng cố", icon: "🧩" },
    { label: "Vận dụng", icon: "💡" },
    { label: "Tổng hợp", icon: "🏆" },
  ];

  function buildFullLessonCatalog(baseLessons, perSubjectPerGrade = 60) {
    const out = [];
    for (let grade = 1; grade <= 5; grade++) {
      for (const subject of ["math", "english"]) {
        const subPrefix = subject === "math" ? "math" : "eng";
        const core = baseLessons.filter((l) => l.grade === grade && l.subject === subject);
        const targetQCount = subject === "math" ? 60 : 30;
        const templateIds = core.map((c) => c.id);

        // Push curated core lessons (1..4)
        core.forEach((c) => {
          out.push({
            id: c.id,
            grade: c.grade,
            subject: c.subject,
            title: c.title,
            shortDesc: c.shortDesc,
            icon: c.icon,
            sourceTemplateId: c.id,
            baseQuestions: c.questions ? c.questions.slice() : [],
            questionCount: targetQCount,
            isBuiltIn: true,
          });
        });

        // Generate lessons 5..perSubjectPerGrade cleanly
        for (let num = core.length + 1; num <= perSubjectPerGrade; num++) {
          const tplLesson = core[(num - 1) % core.length];
          const stage = STAGE_TAGS[(Math.floor((num - 1) / core.length) + num) % STAGE_TAGS.length];
          const shortTopic = tplLesson.title.split("(")[0].trim();
          const id = `g${grade}-${subPrefix}-${num}`;
          out.push({
            id,
            grade,
            subject,
            title: `${shortTopic} — ${stage.label}`,
            shortDesc: `Bài ${num}: ${targetQCount} câu ${subject === "math" ? "Toán" : "Tiếng Anh"} ${stage.label.toLowerCase()} theo trình độ Lớp ${grade}.`,
            icon: num % 3 === 0 ? stage.icon : tplLesson.icon,
            sourceTemplateId: tplLesson.id || templateIds[0],
            baseQuestions: [],
            questionCount: targetQCount,
            isBuiltIn: true,
          });
        }
      }
    }
    return out;
  }

  function getLessonQuestions(lesson) {
    if (!lesson) return [];
    // If custom lesson already has inline questions array
    if (Array.isArray(lesson.questions) && !lesson.isBuiltIn) {
      return lesson.questions;
    }
    if (_qCache.has(lesson.id)) return _qCache.get(lesson.id);

    const targetCount = lesson.questionCount || (lesson.subject === "math" ? 60 : 30);
    const tplId = lesson.sourceTemplateId || lesson.id;
    const rng = makeRng(hashStr(lesson.id));
    const list = (lesson.baseQuestions || []).slice();
    let genIdx = 0;
    while (list.length < targetCount) {
      const q =
        lesson.subject === "math"
          ? makeMathQuestion(tplId, genIdx, rng)
          : makeEnglishQuestion(tplId, genIdx, rng);
      // Scope ID uniquely per lesson so analytics & mistake queue map cleanly to the exact lesson
      q.id = `${lesson.id}-gen-${genIdx + 1}`;
      list.push(q);
      genIdx++;
    }
    const finalQs = list.slice(0, targetCount);
    _qCache.set(lesson.id, finalQs);
    return finalQs;
  }

  function expandLessons(baseLessons) {
    return buildFullLessonCatalog(baseLessons, 60);
  }

  function generateCustomRandomQuiz(grade, subject, count = 10) {
    const rng = makeRng(Date.now() ^ Math.floor(Math.random() * 1e9));
    const subPrefix = subject === "math" ? "math" : "eng";
    const templateIds = [1, 2, 3, 4].map((n) => `g${grade}-${subPrefix}-${n}`);
    const questions = [];

    if (subject === "math") {
      for (let i = 0; i < count; i++) {
        const lid = templateIds[i % templateIds.length];
        questions.push(makeMathQuestion(lid, rInt(rng, 0, 500) + i, rng));
      }
    } else {
      for (let i = 0; i < count; i++) {
        const lid = templateIds[i % templateIds.length];
        questions.push(makeEnglishQuestion(lid, rInt(rng, 0, 500) + i, rng));
      }
    }

    const subjName = subject === "math" ? "Toán học" : "Tiếng Anh";
    return {
      id: `custom-rand-${subject}-g${grade}-${Date.now()}`,
      grade: Number(grade),
      subject,
      title: `Bài tập ngẫu nhiên ${subjName} Lớp ${grade} (${count} câu)`,
      shortDesc: `Bộ ${count} câu hỏi ${subjName} sinh ngẫu nhiên theo trình độ Lớp ${grade}.`,
      icon: subject === "math" ? "🎲" : "🎧",
      isRandom: true,
      questions,
    };
  }

  // Optional client-side Gemini AI question generator (requires user-provided API key)
  async function generateWithGeminiAI({ apiKey, grade, subject, subjectName, topic, count }) {
    if (!apiKey || !apiKey.trim()) {
      throw new Error("Vui lòng nhập Gemini API Key để dùng chế độ tạo bằng AI.");
    }
    const subjName = subjectName || (subject === "math" ? "Toán học" : subject === "english" ? "Tiếng Anh" : subject);
    const safeCount = Math.min(20, Math.max(3, Number(count) || 5));
    const userTopic = topic && topic.trim() ? topic.trim() : `Tổng hợp ${subjName} lớp ${grade}`;

    const englishExtras =
      subject === "english"
        ? `,
    "speakText": "Từ hoặc câu tiếng Anh ngắn để máy đọc",
    "listenOnly": false`
        : "";
    const englishListenRule =
      subject === "english"
        ? `\n- Khoảng 1/3 số câu hãy tạo dạng NGHE ẨN CHỮ: đặt "listenOnly": true, "prompt": "Nghe phát âm và chọn nghĩa đúng!", "visual": "🎧", đặt từ/câu tiếng Anh vào "speakText" (KHÔNG ghi từ tiếng Anh đó trong "prompt" hay "options"), và 4 "options" là nghĩa tiếng Việt kèm emoji minh họa.`
        : "";

    const promptText = `Bạn là giáo viên tiểu học Việt Nam. Hãy tạo đúng ${safeCount} câu hỏi trắc nghiệm môn ${subjName} cho học sinh Lớp ${grade}, chủ đề: "${userTopic}".
Yêu cầu:
- Trả về DUY NHẤT một mảng JSON hợp lệ (không bọc giải thích thừa).
- Mỗi phần tử có cấu trúc:
  {
    "prompt": "Nội dung câu hỏi ngắn gọn, dễ hiểu bằng tiếng Việt",
    "visual": "1 biểu tượng emoji hoặc phép tính ngắn minh họa",
    "options": ["Đáp án A", "Đáp án B", "Đáp án C", "Đáp án D"],
    "answer": 0,
    "hint": "Gợi ý nhẹ nhàng cho học sinh",
    "explain": "Giải thích ngắn gọn tại sao đúng"${englishExtras}
  }
- "answer" là số nguyên từ 0 đến 3 tương ứng với vị trí đáp án đúng trong mảng "options".
- Đảm bảo đáp án chính xác tuyệt đối 100%, không trùng lặp đáp án.${englishListenRule}`;

    async function callModel(modelName) {
      const cleanName = modelName.replace(/^models\//, "");
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanName)}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
      return fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.5,
            responseMimeType: "application/json",
          },
        }),
      });
    }

    const candidates = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-flash-latest"];
    let res = null;
    let lastErrText = "";
    let usedModel = "";

    for (const modelName of candidates) {
      const attempt = await callModel(modelName);
      if (attempt.ok) {
        res = attempt;
        usedModel = modelName;
        break;
      }
      lastErrText = await attempt.text().catch(() => "");
      // Only fall back to another model on 404 (retired/not found)
      if (attempt.status !== 404) {
        res = attempt;
        break;
      }
    }

    // If hardcoded candidates all returned 404, auto-discover active Flash models via ListModels
    if (!res) {
      const listRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`
      );
      if (listRes.ok) {
        const listData = await listRes.json();
        const available = (listData.models || []).filter(
          (m) =>
            Array.isArray(m.supportedGenerationMethods) &&
            m.supportedGenerationMethods.includes("generateContent") &&
            /gemini/i.test(m.name) &&
            !/embedding|imagen|veo|tts|audio|live|aqa|robotics/i.test(m.name)
        );
        const preferred =
          available.find((m) => /flash/i.test(m.name) && !/image|preview/i.test(m.name)) ||
          available.find((m) => /flash/i.test(m.name)) ||
          available[0];
        if (preferred) {
          usedModel = preferred.name.replace(/^models\//, "");
          res = await callModel(usedModel);
          if (!res.ok) lastErrText = await res.text().catch(() => "");
        }
      }
    }

    if (!res || !res.ok) {
      const status = res ? res.status : "network";
      let msg = lastErrText;
      try {
        const parsedErr = JSON.parse(lastErrText);
        if (parsedErr?.error?.message) msg = parsedErr.error.message;
      } catch {
        // keep raw snippet
      }
      throw new Error(`Không gọi được Gemini API (${status}): ${String(msg).slice(0, 180)}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const arr = JSON.parse(cleaned);
    if (!Array.isArray(arr) || !arr.length) {
      throw new Error("AI trả về dữ liệu chưa đúng định dạng mảng câu hỏi.");
    }

    const questions = arr.map((q, i) => {
      const speakText = q.speakText ? String(q.speakText).trim() : undefined;
      return {
        id: `ai-${Date.now()}-${i}`,
        prompt: String(q.prompt || "Câu hỏi"),
        visual: q.visual ? String(q.visual) : undefined,
        speakText: speakText || undefined,
        listenOnly: Boolean(subject === "english" && q.listenOnly && speakText),
        options: Array.isArray(q.options) && q.options.length === 4 ? q.options.map(String) : ["A", "B", "C", "D"],
        answer: Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3 ? q.answer : 0,
        hint: q.hint ? String(q.hint) : undefined,
        explain: q.explain ? String(q.explain) : "Hãy ghi nhớ kiến thức này nhé!",
      };
    });

    return {
      id: `ai-quiz-${subject}-g${grade}-${Date.now()}`,
      grade: Number(grade),
      subject,
      title: `✨ Bài tập AI: ${userTopic} (Lớp ${grade})`,
      shortDesc: `${questions.length} câu hỏi được tạo bằng Gemini AI${usedModel ? ` (${usedModel})` : ""}.`,
      icon: "🤖",
      isRandom: true,
      questions,
    };
  }

  return {
    buildFullLessonCatalog,
    getLessonQuestions,
    expandLessons,
    generateCustomRandomQuiz,
    generateWithGeminiAI,
  };
})();
