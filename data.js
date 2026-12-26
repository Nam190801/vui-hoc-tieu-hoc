// Curriculum data, question bank (Grades 1–5, Math & English), seeded students & submissions

const GRADES = [
  { id: 1, name: "Lớp 1", classCode: "1A1", tag: "Khởi đầu vui", emoji: "🌱", color: "#f43f5e" },
  { id: 2, name: "Lớp 2", classCode: "2A1", tag: "Khám phá", emoji: "🌼", color: "#f97316" },
  { id: 3, name: "Lớp 3", classCode: "3A1", tag: "Tăng tốc", emoji: "🚀", color: "#10b981" },
  { id: 4, name: "Lớp 4", classCode: "4A1", tag: "Tự tin", emoji: "⭐", color: "#2563eb" },
  { id: 5, name: "Lớp 5", classCode: "5A1", tag: "Về đích", emoji: "🏆", color: "#7c3aed" },
];

const SUBJECTS = [
  {
    id: "math",
    name: "Toán học",
    emoji: "🔢",
    desc: "Cộng, trừ, nhân, chia, hình học & toán lời văn vui",
    color: "#fb8500",
  },
  {
    id: "english",
    name: "Tiếng Anh",
    emoji: "🔤",
    desc: "Từ vựng, nghe phát âm, ngữ pháp & câu giao tiếp",
    color: "#2e90fa",
  },
];

const BADGES = [
  { id: "first_quiz", icon: "🌟", name: "Bước chân đầu tiên", desc: "Hoàn thành bài đầu tiên" },
  { id: "perfect_score", icon: "👑", name: "Điểm 10 tròn trĩnh", desc: "Đạt 100% ở một bài bất kỳ" },
  { id: "math_fan", icon: "🧮", name: "Nhà toán học nhí", desc: "Hoàn thành 2 bài Toán" },
  { id: "english_star", icon: "🎧", name: "Ngôi sao Tiếng Anh", desc: "Hoàn thành 2 bài Tiếng Anh" },
  { id: "star_collector", icon: "💎", name: "Sưu tầm sao", desc: "Tích lũy từ 30 sao trở lên" },
  { id: "mistake_fixer", icon: "🛠️", name: "Vượt khó thành công", desc: "Sửa đúng câu trong Góc sửa lỗi" },
];

const INITIAL_LESSONS = [
  // ---- GRADE 1: MATH ----
  {
    id: "g1-math-1",
    grade: 1,
    subject: "math",
    title: "Đếm số & Phép cộng trong phạm vi 10",
    shortDesc: "Nhìn hình đếm đồ vật và tính phép cộng thật nhanh.",
    icon: "🍎",
    questions: [
      {
        id: "g1m1-1",
        prompt: "Có mấy quả táo trên màn hình?",
        visual: "🍎🍎🍎🍎",
        options: ["3 quả", "4 quả", "5 quả", "6 quả"],
        answer: 1,
        hint: "Em hãy đếm lần lượt từng quả từ trái sang phải nhé!",
        explain: "Đếm lần lượt: 1, 2, 3, 4. Có tất cả 4 quả táo.",
      },
      {
        id: "g1m1-2",
        prompt: "3 + 2 = ?",
        visual: "🌟🌟🌟  +  🌟🌟",
        options: ["4", "5", "6", "3"],
        answer: 1,
        hint: "Đếm thêm 2 sau số 3: 4, 5.",
        explain: "3 cộng 2 bằng 5.",
      },
      {
        id: "g1m1-3",
        prompt: "4 + 3 = ?",
        visual: "🐥🐥🐥🐥  +  🐥🐥🐥",
        options: ["6", "7", "8", "5"],
        answer: 1,
        hint: "Có 4 chú gà, thêm 3 chú nữa là mấy nhỉ?",
        explain: "4 + 3 = 7.",
      },
      {
        id: "g1m1-4",
        prompt: "Số nào lớn hơn trong hai số 6 và 9?",
        visual: "6  ❓  9",
        options: ["Số 6", "Số 9", "Hai số bằng nhau", "Không biết"],
        answer: 1,
        hint: "Khi đếm từ 1 đến 10, số nào đứng sau thì lớn hơn.",
        explain: "Số 9 đứng sau số 6 nên 9 lớn hơn 6.",
      },
      {
        id: "g1m1-5",
        prompt: "5 + 5 = ?",
        visual: "✋  +  ✋",
        options: ["8", "9", "10", "11"],
        answer: 2,
        hint: "Hai bàn tay có tất cả mấy ngón tay?",
        explain: "5 + 5 = 10.",
      },
      {
        id: "g1m1-6",
        prompt: "Lan có 2 bông hoa, mẹ cho thêm 4 bông. Lan có tất cả mấy bông hoa?",
        visual: "🌸🌸  +  🌸🌸🌸🌸",
        options: ["5 bông", "6 bông", "7 bông", "8 bông"],
        answer: 1,
        hint: "Ta làm phép cộng: 2 + 4.",
        explain: "Lan có tất cả: 2 + 4 = 6 (bông hoa).",
      },
    ],
  },
  {
    id: "g1-math-2",
    grade: 1,
    subject: "math",
    title: "Phép trừ & Hình học quanh em",
    shortDesc: "Làm quen phép trừ đơn giản và nhận biết hình vuông, tròn, tam giác.",
    icon: "🔺",
    questions: [
      {
        id: "g1m2-1",
        prompt: "7 − 3 = ?",
        visual: "🎈🎈🎈🎈  (3 quả bay mất)",
        options: ["3", "4", "5", "2"],
        answer: 1,
        hint: "Đếm ngược 3 bước từ 7: 6, 5, 4.",
        explain: "7 trừ 3 bằng 4.",
      },
      {
        id: "g1m2-2",
        prompt: "Hình nào có 3 cạnh?",
        visual: "🔺  ⬜  ⚪",
        options: ["Hình tròn", "Hình vuông", "Hình tam giác", "Hình chữ nhật"],
        answer: 2,
        hint: "Tam nghĩa là ba đó em!",
        explain: "Hình tam giác có 3 cạnh và 3 góc.",
      },
      {
        id: "g1m2-3",
        prompt: "9 − 5 = ?",
        visual: "9  −  5  =  ?",
        options: ["3", "4", "5", "6"],
        answer: 1,
        hint: "5 cộng mấy thì bằng 9?",
        explain: "9 − 5 = 4 (vì 4 + 5 = 9).",
      },
      {
        id: "g1m2-4",
        prompt: "Số liền sau của số 7 là số nào?",
        visual: "6 → 7 → ❓",
        options: ["5", "6", "8", "9"],
        answer: 2,
        hint: "Lấy 7 cộng thêm 1 nhé!",
        explain: "Số liền sau của 7 là 8.",
      },
      {
        id: "g1m2-5",
        prompt: "Có 6 viên kẹo, Nam ăn mất 2 viên. Còn lại mấy viên kẹo?",
        visual: "🍬🍬🍬🍬🍬🍬",
        options: ["3 viên", "4 viên", "5 viên", "8 viên"],
        answer: 1,
        hint: "Ăn mất là mình bớt đi: 6 − 2.",
        explain: "Còn lại: 6 − 2 = 4 (viên kẹo).",
      },
    ],
  },

  // ---- GRADE 1: ENGLISH ----
  {
    id: "g1-eng-1",
    grade: 1,
    subject: "english",
    title: "Colors & Animals (Màu sắc & Con vật)",
    shortDesc: "Nghe phát âm và chọn đúng tên con vật, màu sắc tiếng Anh.",
    icon: "🐱",
    questions: [
      {
        id: "g1e1-1",
        prompt: "Từ tiếng Anh nào nghĩa là 'Con mèo'?",
        visual: "🐱",
        speakText: "cat",
        options: ["Dog", "Cat", "Bird", "Fish"],
        answer: 1,
        hint: "Bấm nút loa để nghe phát âm gợi ý nhé!",
        explain: "Cat = con mèo. Dog = con chó, Bird = con chim, Fish = con cá.",
      },
      {
        id: "g1e1-2",
        prompt: "Nghe và chọn đúng màu sắc!",
        visual: "🎧",
        listenOnly: true,
        speakText: "Red",
        options: ["Màu xanh dương (Blue)", "Màu vàng (Yellow)", "Màu đỏ (Red)", "Màu xanh lá (Green)"],
        answer: 2,
        hint: "Bấm vào biểu tượng loa để nghe lại nhé.",
        explain: "Red nghĩa là màu đỏ (🔴).",
      },
      {
        id: "g1e1-3",
        prompt: "Quả chuối có màu gì bằng tiếng Anh?",
        visual: "🍌",
        speakText: "Yellow banana",
        options: ["Yellow", "Black", "Pink", "Purple"],
        answer: 0,
        hint: "Màu vàng trong tiếng Anh bắt đầu bằng chữ Y.",
        explain: "Yellow nghĩa là màu vàng.",
      },
      {
        id: "g1e1-4",
        prompt: "'Dog' là con vật nào?",
        visual: "🐾",
        speakText: "Dog",
        options: ["Con cá 🐟", "Con chó 🐶", "Con vịt 🦆", "Con thỏ 🐰"],
        answer: 1,
        hint: "Con vật này rất thích sủa 'gâu gâu'!",
        explain: "Dog = con chó.",
      },
      {
        id: "g1e1-5",
        prompt: "Từ nào nghĩa là 'Màu xanh lá cây'?",
        visual: "🍀🌿",
        speakText: "Green",
        options: ["Blue", "Orange", "Green", "White"],
        answer: 2,
        hint: "Màu của lá cây bắt đầu bằng chữ G.",
        explain: "Green = màu xanh lá cây.",
      },
      {
        id: "g1e1-6",
        prompt: "Nghe từ tiếng Anh và chọn con vật tương ứng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "Duck",
        options: ["Con vịt 🦆", "Con mèo 🐱", "Con voi 🐘", "Con ong 🐝"],
        answer: 0,
        hint: "Hãy nghe âm đầu 'Đắc'.",
        explain: "Duck = con vịt.",
      },
    ],
  },
  {
    id: "g1-eng-2",
    grade: 1,
    subject: "english",
    title: "Numbers & Greetings (Số đếm & Chào hỏi)",
    shortDesc: "Học đếm 1–10 và câu chào đơn giản hằng ngày.",
    icon: "👋",
    questions: [
      {
        id: "g1e2-1",
        prompt: "Số 5 đọc bằng tiếng Anh là gì?",
        visual: "5️⃣",
        speakText: "Five",
        options: ["Four", "Five", "Six", "Seven"],
        answer: 1,
        hint: "Bắt đầu bằng âm 'F'.",
        explain: "Five = 5.",
      },
      {
        id: "g1e2-2",
        prompt: "Khi gặp bạn vào buổi sáng, em nói gì?",
        visual: "🌅👋",
        speakText: "Good morning",
        options: ["Good night", "Good morning", "Goodbye", "Sorry"],
        answer: 1,
        hint: "Morning nghĩa là buổi sáng.",
        explain: "Good morning = Chào buổi sáng!",
      },
      {
        id: "g1e2-3",
        prompt: "Từ 'Thank you' có nghĩa là gì?",
        visual: "🙏💖",
        speakText: "Thank you",
        options: ["Xin lỗi", "Tạm biệt", "Cảm ơn bạn", "Xin chào"],
        answer: 2,
        hint: "Ta nói câu này khi được người khác giúp đỡ.",
        explain: "Thank you = Cảm ơn bạn.",
      },
      {
        id: "g1e2-4",
        prompt: "'Eight' là số mấy?",
        visual: "🎧",
        listenOnly: true,
        speakText: "Eight",
        options: ["Số 6", "Số 7", "Số 8", "Số 9"],
        answer: 2,
        hint: "Số này đứng ngay sau số 7 (seven).",
        explain: "Eight = số 8.",
      },
      {
        id: "g1e2-5",
        prompt: "Chọn câu trả lời đúng: 'What is your name?'",
        visual: "💬",
        speakText: "What is your name?",
        options: ["My name is An.", "I am red.", "It is a cat.", "Goodbye!"],
        answer: 0,
        hint: "Câu hỏi này hỏi về tên của em.",
        explain: "Khi được hỏi tên, em trả lời: My name is + tên.",
      },
    ],
  },

  // ---- GRADE 2: MATH ----
  {
    id: "g2-math-1",
    grade: 2,
    subject: "math",
    title: "Cộng trừ có nhớ trong phạm vi 100",
    shortDesc: "Rèn tính nhẩm cộng trừ 2 chữ số thật chính xác.",
    icon: "🧮",
    questions: [
      {
        id: "g2m1-1",
        prompt: "28 + 15 = ?",
        visual: "28  +  15  =  ?",
        options: ["33", "43", "42", "35"],
        answer: 1,
        hint: "8 + 5 = 13 (viết 3 nhớ 1). 2 + 1 + 1 = 4.",
        explain: "28 + 15 = 43.",
      },
      {
        id: "g2m1-2",
        prompt: "64 − 29 = ?",
        visual: "64  −  29  =  ?",
        options: ["35", "45", "34", "36"],
        answer: 0,
        hint: "Mẹo nhanh: 64 − 30 + 1.",
        explain: "64 − 29 = 35.",
      },
      {
        id: "g2m1-3",
        prompt: "Số lớn nhất có 2 chữ số là số nào?",
        visual: "10 ... ❓ ... 100",
        options: ["90", "98", "99", "100"],
        answer: 2,
        hint: "Số này đứng ngay trước số 100.",
        explain: "Số lớn nhất có 2 chữ số là 99 (100 có 3 chữ số).",
      },
      {
        id: "g2m1-4",
        prompt: "Một cửa hàng có 45 quyển vở, đã bán 18 quyển. Hỏi còn lại bao nhiêu quyển?",
        visual: "📓 45 − 18 = ?",
        options: ["26 quyển", "27 quyển", "28 quyển", "37 quyển"],
        answer: 1,
        hint: "Ta tính: 45 − 18.",
        explain: "Còn lại: 45 − 18 = 27 (quyển vở).",
      },
      {
        id: "g2m1-5",
        prompt: "Tìm x:  x + 12 = 30",
        visual: "❓ + 12 = 30",
        options: ["16", "18", "22", "42"],
        answer: 1,
        hint: "Muốn tìm số hạng chưa biết, lấy tổng trừ số hạng đã biết.",
        explain: "x = 30 − 12 = 18.",
      },
      {
        id: "g2m1-6",
        prompt: "37 + 23 = ?",
        visual: "37  +  23  =  ?",
        options: ["50", "59", "60", "61"],
        answer: 2,
        hint: "7 + 3 = 10 tròn chục rồi cộng phần chục nhé!",
        explain: "37 + 23 = 60.",
      },
    ],
  },
  {
    id: "g2-math-2",
    grade: 2,
    subject: "math",
    title: "Bảng nhân 2, 5 & Xem đồng hồ",
    shortDesc: "Làm quen phép nhân cơ bản và đọc giờ đúng.",
    icon: "⏰",
    questions: [
      {
        id: "g2m2-1",
        prompt: "2 × 6 = ?",
        visual: "🍒🍒  ×  6 nhóm",
        options: ["10", "12", "14", "8"],
        answer: 1,
        hint: "2 nhân 6 bằng 6 + 6.",
        explain: "2 × 6 = 12.",
      },
      {
        id: "g2m2-2",
        prompt: "5 × 4 = ?",
        visual: "✋✋✋✋",
        options: ["15", "20", "25", "9"],
        answer: 1,
        hint: "Đếm cách 5 bốn lần: 5, 10, 15, ...",
        explain: "5 × 4 = 20.",
      },
      {
        id: "g2m2-3",
        prompt: "Đồng hồ dưới đây đang chỉ mấy giờ?",
        clockHour: 8,
        clockMin: 0,
        options: ["7 giờ đúng", "8 giờ đúng", "9 giờ đúng", "12 giờ đúng"],
        answer: 1,
        hint: "Kim ngắn chỉ giờ, kim dài chỉ số 12 là giờ đúng.",
        explain: "Kim ngắn chỉ số 8, kim dài chỉ số 12 nên là 8 giờ đúng.",
      },
      {
        id: "g2m2-4",
        prompt: "1 dm (đề-xi-mét) bằng bao nhiêu cm?",
        visual: "📏 1 dm = ? cm",
        options: ["5 cm", "10 cm", "100 cm", "1000 cm"],
        answer: 1,
        hint: "Đề-xi-mét lớn hơn xăng-ti-mét 10 lần.",
        explain: "1 dm = 10 cm.",
      },
      {
        id: "g2m2-5",
        prompt: "Có 5 đĩa cam, mỗi đĩa 3 quả. Hỏi có tất cả bao nhiêu quả cam?",
        visual: "🍊 × 3 × 5 đĩa",
        options: ["8 quả", "12 quả", "15 quả", "18 quả"],
        answer: 2,
        hint: "Ta lấy 3 nhân 5.",
        explain: "Tổng số quả cam: 3 × 5 = 15 (quả).",
      },
    ],
  },

  // ---- GRADE 2: ENGLISH ----
  {
    id: "g2-eng-1",
    grade: 2,
    subject: "english",
    title: "My Family & Toys (Gia đình & Đồ chơi)",
    shortDesc: "Từ vựng gần gũi về thành viên gia đình và đồ chơi.",
    icon: "🧸",
    questions: [
      {
        id: "g2e1-1",
        prompt: "'Mother' nghĩa là ai trong gia đình?",
        visual: "👩❤️",
        speakText: "Mother",
        options: ["Bố", "Mẹ", "Anh trai", "Bà"],
        answer: 1,
        hint: "Có thể gọi thân mật là 'Mom'.",
        explain: "Mother = Mẹ.",
      },
      {
        id: "g2e1-2",
        prompt: "Từ tiếng Anh nào nghĩa là 'Quả bóng'?",
        visual: "⚽",
        speakText: "Ball",
        options: ["Doll", "Ball", "Kite", "Car"],
        answer: 1,
        hint: "Bắt đầu bằng chữ B.",
        explain: "Ball = quả bóng. Doll = búp bê, Kite = con diều.",
      },
      {
        id: "g2e1-3",
        prompt: "Nghe và chọn đồ chơi đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "Teddy bear",
        options: ["Xe ô tô 🚗", "Gấu bông 🧸", "Con diều 🪁", "Xe đạp 🚲"],
        answer: 1,
        hint: "Bear nghĩa là con gấu.",
        explain: "Teddy bear = gấu bông.",
      },
      {
        id: "g2e1-4",
        prompt: "Hoàn thành câu: 'This is my ___.' (Đây là bố của em)",
        visual: "👨",
        speakText: "This is my father.",
        options: ["sister", "father", "grandmother", "cat"],
        answer: 1,
        hint: "Từ chỉ bố bắt đầu bằng chữ F.",
        explain: "This is my father = Đây là bố của em.",
      },
      {
        id: "g2e1-5",
        prompt: "'Kite' là đồ vật nào?",
        visual: "🌤️",
        speakText: "Kite",
        options: ["Con diều 🪁", "Quyển sách 📘", "Cái bút ✏️", "Quả táo 🍎"],
        answer: 0,
        hint: "Em thường thả nó bay trên trời khi có gió.",
        explain: "Kite = con diều.",
      },
    ],
  },
  {
    id: "g2-eng-2",
    grade: 2,
    subject: "english",
    title: "Food & School Things (Đồ ăn & Học tập)",
    shortDesc: "Phân biệt đồ ăn quen thuộc và đồ dùng học tập.",
    icon: "🎒",
    questions: [
      {
        id: "g2e2-1",
        prompt: "Từ nào nghĩa là 'Quyển sách'?",
        visual: "📚",
        speakText: "Book",
        options: ["Pen", "Book", "Bag", "Ruler"],
        answer: 1,
        hint: "Bắt đầu bằng chữ B và có hai chữ O.",
        explain: "Book = quyển sách.",
      },
      {
        id: "g2e2-2",
        prompt: "'Milk' là thức uống nào?",
        visual: "🥛",
        speakText: "Milk",
        options: ["Nước cam", "Sữa", "Trà", "Nước lọc"],
        answer: 1,
        hint: "Thức uống màu trắng rất tốt cho xương.",
        explain: "Milk = sữa.",
      },
      {
        id: "g2e2-3",
        prompt: "I have a ___ . (Em có một cái thước kẻ)",
        visual: "📏",
        speakText: "I have a ruler.",
        options: ["ruler", "apple", "fish", "shoe"],
        answer: 0,
        hint: "Bắt đầu bằng chữ R.",
        explain: "Ruler = cái thước kẻ.",
      },
      {
        id: "g2e2-4",
        prompt: "Nghe và chọn đáp án đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "Ice cream",
        options: ["Bánh mì 🍞", "Kem 🍦", "Trứng 🥚", "Phô mai 🧀"],
        answer: 1,
        hint: "Món ăn ngọt và mát lạnh.",
        explain: "Ice cream = kem.",
      },
      {
        id: "g2e2-5",
        prompt: "'Open your book, please.' nghĩa là gì?",
        visual: "📖",
        speakText: "Open your book, please.",
        options: ["Hãy đóng sách lại", "Hãy mở sách ra", "Hãy đứng lên", "Hãy ngồi xuống"],
        answer: 1,
        hint: "Open nghĩa là mở.",
        explain: "Open your book, please = Làm ơn mở sách của em ra.",
      },
    ],
  },

  // ---- GRADE 3: MATH ----
  {
    id: "g3-math-1",
    grade: 3,
    subject: "math",
    title: "Nhân chia trong bảng 6, 7, 8, 9",
    shortDesc: "Thành thạo phép nhân chia và thứ tự thực hiện phép tính.",
    icon: "✖️",
    questions: [
      {
        id: "g3m1-1",
        prompt: "7 × 8 = ?",
        visual: "7  ×  8  =  ?",
        options: ["54", "56", "58", "48"],
        answer: 1,
        hint: "Mẹo: 5, 6, 7, 8 → 56 = 7 × 8!",
        explain: "7 × 8 = 56.",
      },
      {
        id: "g3m1-2",
        prompt: "63 ÷ 9 = ?",
        visual: "63  ÷  9  =  ?",
        options: ["6", "7", "8", "9"],
        answer: 1,
        hint: "9 nhân mấy bằng 63?",
        explain: "63 ÷ 9 = 7.",
      },
      {
        id: "g3m1-3",
        prompt: "Tính giá trị biểu thức: 12 + 6 × 3 = ?",
        visual: "12 + 6 × 3",
        options: ["54", "30", "24", "21"],
        answer: 1,
        hint: "Nhân chia trước, cộng trừ sau nhé!",
        explain: "6 × 3 = 18; sau đó 12 + 18 = 30.",
      },
      {
        id: "g3m1-4",
        prompt: "Một hộp có 8 cái bút. Hỏi 6 hộp như thế có bao nhiêu cái bút?",
        visual: "📦×6 (mỗi hộp 8 bút)",
        options: ["42 cái", "46 cái", "48 cái", "54 cái"],
        answer: 2,
        hint: "Lấy số bút một hộp nhân số hộp: 8 × 6.",
        explain: "8 × 6 = 48 (cái bút).",
      },
      {
        id: "g3m1-5",
        prompt: "Gấp số 9 lên 6 lần ta được số nào?",
        visual: "9 × 6 = ?",
        options: ["45", "54", "56", "63"],
        answer: 1,
        hint: "'Gấp lên' nghĩa là làm phép nhân.",
        explain: "9 × 6 = 54.",
      },
      {
        id: "g3m1-6",
        prompt: "56 viên bi chia đều vào 7 túi. Mỗi túi có mấy viên bi?",
        visual: "56 ÷ 7 = ?",
        options: ["6 viên", "7 viên", "8 viên", "9 viên"],
        answer: 2,
        hint: "7 × 8 = 56.",
        explain: "Mỗi túi có: 56 ÷ 7 = 8 (viên bi).",
      },
    ],
  },
  {
    id: "g3-math-2",
    grade: 3,
    subject: "math",
    title: "Chu vi hình chữ nhật & Đo lường",
    shortDesc: "Tính chu vi hình vuông, chữ nhật và đổi đơn vị đo.",
    icon: "📐",
    questions: [
      {
        id: "g3m2-1",
        prompt: "Hình vuông cạnh 5 cm có chu vi là bao nhiêu?",
        visual: "⬜ cạnh 5 cm",
        options: ["10 cm", "15 cm", "20 cm", "25 cm"],
        answer: 2,
        hint: "Chu vi hình vuông = độ dài cạnh × 4.",
        explain: "5 × 4 = 20 (cm).",
      },
      {
        id: "g3m2-2",
        prompt: "Hình chữ nhật dài 8 cm, rộng 4 cm có chu vi là:",
        visual: "▭ 8 cm × 4 cm",
        options: ["12 cm", "24 cm", "32 cm", "20 cm"],
        answer: 1,
        hint: "Chu vi = (dài + rộng) × 2.",
        explain: "(8 + 4) × 2 = 24 (cm).",
      },
      {
        id: "g3m2-3",
        prompt: "1 mét (m) bằng bao nhiêu xăng-ti-mét (cm)?",
        visual: "1 m = ? cm",
        options: ["10 cm", "100 cm", "1000 cm", "50 cm"],
        answer: 1,
        hint: "1 m = 10 dm = ... cm.",
        explain: "1 m = 100 cm.",
      },
      {
        id: "g3m2-4",
        prompt: "Đồng hồ chỉ mấy giờ?",
        clockHour: 3,
        clockMin: 30,
        options: ["3 giờ đúng", "3 giờ 30 phút", "6 giờ 15 phút", "4 giờ 30 phút"],
        answer: 1,
        hint: "Kim dài chỉ số 6 là 30 phút (rưỡi).",
        explain: "Đồng hồ chỉ 3 giờ 30 phút (3 giờ rưỡi).",
      },
      {
        id: "g3m2-5",
        prompt: "Số liền trước của 1 000 là:",
        visual: "❓ → 1 000",
        options: ["990", "998", "999", "1 001"],
        answer: 2,
        hint: "Lấy 1 000 trừ 1.",
        explain: "1 000 − 1 = 999.",
      },
    ],
  },

  // ---- GRADE 3: ENGLISH ----
  {
    id: "g3-eng-1",
    grade: 3,
    subject: "english",
    title: "Hobbies & Daily Actions (Sở thích & Hoạt động)",
    shortDesc: "Mẫu câu 'I like...' và các động từ hằng ngày.",
    icon: "⚽",
    questions: [
      {
        id: "g3e1-1",
        prompt: "Chọn câu đúng: 'Em thích bơi lội.'",
        visual: "🏊‍♂️",
        speakText: "I like swimming.",
        options: ["I like running.", "I like swimming.", "I like singing.", "I like cooking."],
        answer: 1,
        hint: "Swim nghĩa là bơi.",
        explain: "I like swimming = Em thích bơi lội.",
      },
      {
        id: "g3e1-2",
        prompt: "'She ___ my friend.' Điền từ đúng vào chỗ trống:",
        visual: "👧🤝",
        speakText: "She is my friend.",
        options: ["am", "is", "are", "be"],
        answer: 1,
        hint: "Chủ ngữ 'She' đi với động từ to be nào?",
        explain: "She/He/It đi với 'is'.",
      },
      {
        id: "g3e1-3",
        prompt: "Từ nào nghĩa là 'Đọc sách'?",
        visual: "📖",
        speakText: "Reading",
        options: ["Drawing", "Reading", "Dancing", "Jumping"],
        answer: 1,
        hint: "Read = đọc.",
        explain: "Reading = đọc sách. Drawing = vẽ, Dancing = nhảy múa.",
      },
      {
        id: "g3e1-4",
        prompt: "'How are you?' — Em trả lời sao cho tự nhiên nhất?",
        visual: "😊",
        speakText: "How are you?",
        options: ["I am fine, thank you.", "I am ten books.", "It is blue.", "Yes, I do."],
        answer: 0,
        hint: "Câu hỏi hỏi thăm sức khỏe của em.",
        explain: "I am fine, thank you = Em khỏe, cảm ơn ạ!",
      },
      {
        id: "g3e1-5",
        prompt: "Nghe và chọn hoạt động đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "Playing football",
        options: ["Chơi bóng đá ⚽", "Nghe nhạc 🎵", "Vẽ tranh 🎨", "Đạp xe 🚲"],
        answer: 0,
        hint: "Football là môn bóng đá.",
        explain: "Playing football = chơi bóng đá.",
      },
    ],
  },
  {
    id: "g3-eng-2",
    grade: 3,
    subject: "english",
    title: "Weather & Time (Thời tiết & Ngày trong tuần)",
    shortDesc: "Mô tả trời nắng, mưa và nhớ các thứ trong tuần.",
    icon: "🌤️",
    questions: [
      {
        id: "g3e2-1",
        prompt: "Hôm nay trời có nắng: 'It is ___ today.'",
        visual: "☀️",
        speakText: "It is sunny today.",
        options: ["rainy", "sunny", "snowy", "cloudy"],
        answer: 1,
        hint: "Sun nghĩa là mặt trời.",
        explain: "Sunny = trời nắng.",
      },
      {
        id: "g3e2-2",
        prompt: "'Monday' là thứ mấy trong tuần?",
        visual: "📅",
        speakText: "Monday",
        options: ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Chủ Nhật"],
        answer: 0,
        hint: "Ngày đầu tuần đi học!",
        explain: "Monday = Thứ Hai.",
      },
      {
        id: "g3e2-3",
        prompt: "'Rainy' có nghĩa là gì?",
        visual: "🌧️",
        speakText: "Rainy",
        options: ["Trời gió", "Trời mưa", "Trời nắng", "Nhiều mây"],
        answer: 1,
        hint: "Rain = mưa.",
        explain: "Rainy = trời mưa.",
      },
      {
        id: "g3e2-4",
        prompt: "Ngày nào đứng sau 'Friday' (Thứ Sáu)?",
        visual: "📅",
        speakText: "Saturday",
        options: ["Thursday", "Saturday", "Sunday", "Monday"],
        answer: 1,
        hint: "Là Thứ Bảy — bắt đầu bằng chữ S.",
        explain: "Sau Friday (Thứ Sáu) là Saturday (Thứ Bảy).",
      },
      {
        id: "g3e2-5",
        prompt: "'It is windy.' nghĩa là gì?",
        visual: "💨🍃",
        speakText: "It is windy.",
        options: ["Trời lạnh", "Trời có gió", "Trời nóng", "Trời có tuyết"],
        answer: 1,
        hint: "Wind = gió.",
        explain: "It is windy = Trời có gió.",
      },
    ],
  },

  // ---- GRADE 4: MATH ----
  {
    id: "g4-math-1",
    grade: 4,
    subject: "math",
    title: "Phân số & So sánh phân số",
    shortDesc: "Hiểu phân số trực quan, rút gọn và cộng phân số cùng mẫu.",
    icon: "🍕",
    questions: [
      {
        id: "g4m1-1",
        prompt: "Phần tô màu của hình tròn biểu diễn phân số nào?",
        fraction: { num: 3, den: 4 },
        options: ["1/4", "2/4", "3/4", "4/3"],
        answer: 2,
        hint: "Đếm số phần tô màu (tử số) trên tổng số phần bằng nhau (mẫu số).",
        explain: "Hình được chia 4 phần bằng nhau, tô màu 3 phần → 3/4.",
      },
      {
        id: "g4m1-2",
        prompt: "Rút gọn phân số 6/8 ta được phân số tối giản:",
        visual: "6/8 = ?",
        options: ["2/4", "3/4", "3/2", "1/2"],
        answer: 1,
        hint: "Chia cả tử và mẫu cho 2.",
        explain: "6÷2 = 3 và 8÷2 = 4 nên 6/8 = 3/4.",
      },
      {
        id: "g4m1-3",
        prompt: "Tính: 2/7 + 3/7 = ?",
        visual: "2/7 + 3/7",
        options: ["5/14", "5/7", "6/7", "1/7"],
        answer: 1,
        hint: "Cùng mẫu số: cộng hai tử số, giữ nguyên mẫu số.",
        explain: "(2 + 3)/7 = 5/7.",
      },
      {
        id: "g4m1-4",
        prompt: "Phân số nào lớn hơn 1?",
        visual: "So sánh với 1",
        options: ["3/5", "4/4", "7/5", "2/3"],
        answer: 2,
        hint: "Phân số lớn hơn 1 có tử số lớn hơn mẫu số.",
        explain: "7 > 5 nên 7/5 > 1.",
      },
      {
        id: "g4m1-5",
        prompt: "1/2 của 24 là bao nhiêu?",
        visual: "½ × 24 = ?",
        options: ["10", "12", "14", "16"],
        answer: 1,
        hint: "Lấy 24 chia cho 2.",
        explain: "24 ÷ 2 = 12.",
      },
    ],
  },
  {
    id: "g4-math-2",
    grade: 4,
    subject: "math",
    title: "Trung bình cộng & Diện tích",
    shortDesc: "Giải nhanh bài toán trung bình cộng và diện tích hình cơ bản.",
    icon: "📊",
    questions: [
      {
        id: "g4m2-1",
        prompt: "Trung bình cộng của ba số 6, 8 và 10 là:",
        visual: "(6 + 8 + 10) ÷ 3",
        options: ["7", "8", "9", "24"],
        answer: 1,
        hint: "Cộng cả 3 số lại rồi chia cho 3.",
        explain: "(6 + 8 + 10) ÷ 3 = 24 ÷ 3 = 8.",
      },
      {
        id: "g4m2-2",
        prompt: "Diện tích hình chữ nhật dài 12 m, rộng 5 m là:",
        visual: "▭ 12 m × 5 m",
        options: ["34 m²", "60 m²", "50 m²", "17 m²"],
        answer: 1,
        hint: "Diện tích hình chữ nhật = dài × rộng.",
        explain: "12 × 5 = 60 (m²).",
      },
      {
        id: "g4m2-3",
        prompt: "Dấu hiệu chia hết cho 5: Số nào dưới đây chia hết cho 5?",
        visual: "Chọn số đúng",
        options: ["123", "248", "375", "412"],
        answer: 2,
        hint: "Số chia hết cho 5 có chữ số tận cùng là 0 hoặc 5.",
        explain: "375 tận cùng là 5 nên chia hết cho 5.",
      },
      {
        id: "g4m2-4",
        prompt: "2 tấn 50 kg bằng bao nhiêu kg?",
        visual: "1 tấn = 1 000 kg",
        options: ["250 kg", "2 005 kg", "2 050 kg", "2 500 kg"],
        answer: 2,
        hint: "2 tấn = 2 000 kg, rồi cộng thêm 50 kg.",
        explain: "2 000 + 50 = 2 050 (kg).",
      },
      {
        id: "g4m2-5",
        prompt: "Số chia hết cho 3 có đặc điểm gì?",
        visual: "Ví dụ: 123 (1+2+3=6)",
        options: ["Tận cùng là 3", "Tổng các chữ số chia hết cho 3", "Là số lẻ", "Tận cùng là 0"],
        answer: 1,
        hint: "Thử cộng các chữ số của 12, 15, 24 lại xem!",
        explain: "Số có tổng các chữ số chia hết cho 3 thì chia hết cho 3.",
      },
    ],
  },

  // ---- GRADE 4: ENGLISH ----
  {
    id: "g4-eng-1",
    grade: 4,
    subject: "english",
    title: "Subjects & Telling Time (Môn học & Giờ giấc)",
    shortDesc: "Nói về môn học yêu thích và thời khóa biểu.",
    icon: "📚",
    questions: [
      {
        id: "g4e1-1",
        prompt: "Môn học 'Science' là môn gì?",
        visual: "🔬🧪",
        speakText: "Science",
        options: ["Lịch sử", "Khoa học", "Âm nhạc", "Mỹ thuật"],
        answer: 1,
        hint: "Liên quan đến thí nghiệm và tự nhiên.",
        explain: "Science = môn Khoa học.",
      },
      {
        id: "g4e1-2",
        prompt: "'What time is it?' — 7:30 đọc là:",
        visual: "🕢 7:30",
        speakText: "It is seven thirty.",
        options: ["It is seven thirty.", "It is seven thirteen.", "It is six thirty.", "It is seven o'clock."],
        answer: 0,
        hint: "30 là 'thirty' (chú ý phân biệt với 13 'thirteen').",
        explain: "7:30 = seven thirty (hoặc half past seven).",
      },
      {
        id: "g4e1-3",
        prompt: "'Do you have Music on Tuesday?' — Trả lời đồng ý:",
        visual: "🎵",
        speakText: "Yes, I do.",
        options: ["Yes, I am.", "Yes, I do.", "No, I isn't.", "Yes, she does."],
        answer: 1,
        hint: "Câu hỏi bắt đầu bằng 'Do you...' thì trả lời với 'do'.",
        explain: "Yes, I do. / No, I don't.",
      },
      {
        id: "g4e1-4",
        prompt: "Từ nào nghĩa là 'Thư viện'?",
        visual: "🏫📖",
        speakText: "Library",
        options: ["Playground", "Canteen", "Library", "Gym"],
        answer: 2,
        hint: "Nơi có rất nhiều sách để đọc và mượn.",
        explain: "Library = thư viện.",
      },
      {
        id: "g4e1-5",
        prompt: "Điền từ đúng: 'I go to school ___ 7 o'clock.'",
        visual: "🚌 7:00",
        speakText: "I go to school at 7 o'clock.",
        options: ["in", "on", "at", "to"],
        answer: 2,
        hint: "Trước giờ cụ thể ta dùng giới từ gì?",
        explain: "Ta dùng 'at' trước giờ cụ thể: at 7 o'clock.",
      },
    ],
  },
  {
    id: "g4-eng-2",
    grade: 4,
    subject: "english",
    title: "Present Continuous & Countries",
    shortDesc: "Thì hiện tại tiếp diễn và tên các quốc gia quen thuộc.",
    icon: "🌍",
    questions: [
      {
        id: "g4e2-1",
        prompt: "Chọn câu đúng: 'Cô ấy đang vẽ tranh.'",
        visual: "🎨",
        speakText: "She is painting a picture.",
        options: [
          "She paints now.",
          "She is painting a picture.",
          "She are painting a picture.",
          "She painting a picture.",
        ],
        answer: 1,
        hint: "Cấu trúc thì hiện tại tiếp diễn: S + am/is/are + V-ing.",
        explain: "She đi với 'is' + V-ing → She is painting a picture.",
      },
      {
        id: "g4e2-2",
        prompt: "'Where are you from?' — 'I'm from ___.'",
        visual: "🇻🇳",
        speakText: "I am from Vietnam.",
        options: ["Vietnamese", "Vietnam", "Monday", "Hanoi book"],
        answer: 1,
        hint: "Sau 'from' ta dùng tên đất nước.",
        explain: "I'm from Vietnam = Em đến từ Việt Nam.",
      },
      {
        id: "g4e2-3",
        prompt: "Nghe và chọn câu mô tả đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "They are watching TV.",
        options: [
          "Họ đang xem ti vi.",
          "Họ đang nghe nhạc.",
          "Họ đang chơi cờ.",
          "Họ đang ăn tối.",
        ],
        answer: 0,
        hint: "Watch TV là xem ti vi.",
        explain: "They are watching TV = Họ đang xem ti vi.",
      },
      {
        id: "g4e2-4",
        prompt: "Người đến từ Nhật Bản (Japan) có quốc tịch là:",
        visual: "🇯🇵",
        speakText: "Japanese",
        options: ["Japan", "Japanese", "Chinese", "Korean"],
        answer: 1,
        hint: "Thêm đuôi '-ese' sau Japan.",
        explain: "Japan → Japanese (người Nhật / tiếng Nhật).",
      },
      {
        id: "g4e2-5",
        prompt: "Chọn dạng đúng: 'Look! The boys ___ football.'",
        visual: "👦👦⚽",
        speakText: "Look! The boys are playing football.",
        options: ["is playing", "are playing", "plays", "play"],
        answer: 1,
        hint: "'The boys' là số nhiều nên đi với 'are'.",
        explain: "Dấu hiệu 'Look!' → hiện tại tiếp diễn với số nhiều: are playing.",
      },
    ],
  },

  // ---- GRADE 5: MATH ----
  {
    id: "g5-math-1",
    grade: 5,
    subject: "math",
    title: "Số thập phân & Tỉ số phần trăm",
    shortDesc: "Cộng trừ nhân số thập phân và giải toán phần trăm thực tế.",
    icon: "💯",
    questions: [
      {
        id: "g5m1-1",
        prompt: "Tính: 3,5 + 2,75 = ?",
        visual: "3,5 + 2,75",
        options: ["5,25", "6,25", "6,15", "5,80"],
        answer: 1,
        hint: "Viết thẳng dấu phẩy: 3,50 + 2,75.",
        explain: "3,50 + 2,75 = 6,25.",
      },
      {
        id: "g5m1-2",
        prompt: "25% của 80 bằng bao nhiêu?",
        visual: "25% × 80",
        options: ["15", "20", "25", "40"],
        answer: 1,
        hint: "25% chính là 1/4 đó em!",
        explain: "25% của 80 = 80 ÷ 4 = 20.",
      },
      {
        id: "g5m1-3",
        prompt: "Phân số 3/4 viết dưới dạng tỉ số phần trăm là:",
        visual: "3/4 = ? %",
        options: ["25%", "50%", "75%", "80%"],
        answer: 2,
        hint: "3 ÷ 4 = 0,75.",
        explain: "0,75 = 75%.",
      },
      {
        id: "g5m1-4",
        prompt: "Lớp 5A có 40 học sinh, trong đó 50% là nữ. Hỏi có bao nhiêu học sinh nữ?",
        visual: "40 học sinh · 50% nữ",
        options: ["15 bạn", "20 bạn", "25 bạn", "30 bạn"],
        answer: 1,
        hint: "50% là một nửa.",
        explain: "Số học sinh nữ: 40 × 50 ÷ 100 = 20 (bạn).",
      },
      {
        id: "g5m1-5",
        prompt: "Tính: 1,2 × 5 = ?",
        visual: "1,2 × 5",
        options: ["5,2", "6", "6,5", "5,5"],
        answer: 1,
        hint: "12 × 5 = 60, rồi dịch dấu phẩy sang trái 1 chữ số.",
        explain: "1,2 × 5 = 6,0 = 6.",
      },
    ],
  },
  {
    id: "g5-math-2",
    grade: 5,
    subject: "math",
    title: "Hình tam giác, Hình tròn & Chuyển động",
    shortDesc: "Diện tích tam giác, chu vi hình tròn và bài toán vận tốc.",
    icon: "🚀",
    questions: [
      {
        id: "g5m2-1",
        prompt: "Hình tam giác có đáy 10 cm, chiều cao 6 cm. Diện tích là:",
        visual: "🔺 đáy 10 cm · cao 6 cm",
        options: ["60 cm²", "30 cm²", "16 cm²", "32 cm²"],
        answer: 1,
        hint: "S = (đáy × chiều cao) ÷ 2.",
        explain: "(10 × 6) ÷ 2 = 30 (cm²).",
      },
      {
        id: "g5m2-2",
        prompt: "Một ô tô đi với vận tốc 50 km/giờ trong 3 giờ. Quãng đường đi được là:",
        visual: "s = v × t",
        options: ["100 km", "120 km", "150 km", "180 km"],
        answer: 2,
        hint: "Quãng đường = vận tốc × thời gian.",
        explain: "50 × 3 = 150 (km).",
      },
      {
        id: "g5m2-3",
        prompt: "Hình tròn có đường kính 10 cm thì chu vi là: (lấy π = 3,14)",
        visual: "⚪ d = 10 cm",
        options: ["15,7 cm", "31,4 cm", "62,8 cm", "78,5 cm"],
        answer: 1,
        hint: "Chu vi hình tròn = đường kính × 3,14.",
        explain: "10 × 3,14 = 31,4 (cm).",
      },
      {
        id: "g5m2-4",
        prompt: "Thể tích hình lập phương cạnh 3 cm là:",
        visual: "🧊 cạnh 3 cm",
        options: ["9 cm³", "18 cm³", "27 cm³", "36 cm³"],
        answer: 2,
        hint: "V = cạnh × cạnh × cạnh.",
        explain: "3 × 3 × 3 = 27 (cm³).",
      },
      {
        id: "g5m2-5",
        prompt: "1 giờ 30 phút viết dưới dạng giờ thập phân là:",
        visual: "1h30p = ? giờ",
        options: ["1,3 giờ", "1,5 giờ", "1,25 giờ", "1,6 giờ"],
        answer: 1,
        hint: "30 phút = 30 ÷ 60 = 0,5 giờ.",
        explain: "1 + 0,5 = 1,5 (giờ).",
      },
    ],
  },

  // ---- GRADE 5: ENGLISH ----
  {
    id: "g5-eng-1",
    grade: 5,
    subject: "english",
    title: "Past Simple & Weekend Stories",
    shortDesc: "Kể lại chuyến đi, hoạt động cuối tuần ở thì quá khứ đơn.",
    icon: "✈️",
    questions: [
      {
        id: "g5e1-1",
        prompt: "Chọn dạng quá khứ đúng: 'Yesterday, I ___ to the zoo.'",
        visual: "🦁 Yesterday",
        speakText: "Yesterday, I went to the zoo.",
        options: ["go", "goes", "went", "going"],
        answer: 2,
        hint: "'Go' là động từ bất quy tắc ở quá khứ đơn.",
        explain: "Quá khứ của 'go' là 'went'.",
      },
      {
        id: "g5e1-2",
        prompt: "'Where did you go on holiday?' — Câu nào đúng?",
        visual: "🏖️",
        speakText: "Where did you go on holiday?",
        options: [
          "I went to Ha Long Bay.",
          "I go to Ha Long Bay tomorrow.",
          "I going to Ha Long Bay.",
          "I goes to Ha Long Bay.",
        ],
        answer: 0,
        hint: "Câu hỏi có 'did' nên trả lời ở thì quá khứ.",
        explain: "I went to Ha Long Bay = Em đã đi vịnh Hạ Long.",
      },
      {
        id: "g5e1-3",
        prompt: "Dạng quá khứ của động từ 'visit' là:",
        visual: "🏛️ visit → ?",
        speakText: "visited",
        options: ["visit", "visiting", "visited", "visits"],
        answer: 2,
        hint: "Đây là động từ có quy tắc: thêm '-ed'.",
        explain: "visit → visited.",
      },
      {
        id: "g5e1-4",
        prompt: "Từ 'delicious' khi nói về món ăn nghĩa là:",
        visual: "🍜😋",
        speakText: "delicious",
        options: ["Rất đắt", "Rất ngon", "Rất cay", "Rất nguội"],
        answer: 1,
        hint: "Dùng để khen món ăn tuyệt vời!",
        explain: "Delicious = rất ngon.",
      },
      {
        id: "g5e1-5",
        prompt: "Nghe và chọn phương tiện đúng!",
        visual: "🎧",
        listenOnly: true,
        speakText: "By plane",
        options: ["Bằng tàu hỏa 🚆", "Bằng máy bay ✈️", "Bằng xe buýt 🚌", "Bằng thuyền ⛵"],
        answer: 1,
        hint: "Plane bay trên bầu trời.",
        explain: "By plane = bằng máy bay.",
      },
    ],
  },
  {
    id: "g5-eng-2",
    grade: 5,
    subject: "english",
    title: "Future Plans & Reading Skills",
    shortDesc: "Nói về dự định tương lai với 'going to' & 'will'.",
    icon: "🎯",
    questions: [
      {
        id: "g5e2-1",
        prompt: "Chọn câu đúng: 'What would you like to be in the future?'",
        visual: "👨‍⚕️",
        speakText: "I would like to be a doctor.",
        options: [
          "I would like to be a doctor.",
          "I would like being a doctor.",
          "I am yesterday doctor.",
          "I like to doctor.",
        ],
        answer: 0,
        hint: "Cấu trúc: 'I would like to be a/an + nghề nghiệp'.",
        explain: "I would like to be a doctor = Em muốn trở thành bác sĩ.",
      },
      {
        id: "g5e2-2",
        prompt: "Từ nào nghĩa là 'Kỹ sư'?",
        visual: "👷‍♀️🏗️",
        speakText: "Engineer",
        options: ["Teacher", "Engineer", "Farmer", "Singer"],
        answer: 1,
        hint: "Bắt đầu bằng chữ E.",
        explain: "Engineer = kỹ sư.",
      },
      {
        id: "g5e2-3",
        prompt: "Hoàn thành câu: 'We ___ visit our grandparents next Sunday.'",
        visual: "👴👵",
        speakText: "We will visit our grandparents next Sunday.",
        options: ["did", "will", "were", "was"],
        answer: 1,
        hint: "'Next Sunday' là tương lai.",
        explain: "Dùng 'will' + V nguyên mẫu để nói về tương lai.",
      },
      {
        id: "g5e2-4",
        prompt: "Đọc câu: 'Nam reads English books every day because he wants to speak well.' Tại sao Nam đọc sách mỗi ngày?",
        visual: "📘✨",
        speakText: "Nam wants to speak English well.",
        options: [
          "Vì Nam muốn chơi game",
          "Vì Nam muốn nói tiếng Anh giỏi",
          "Vì Nam thích ngủ",
          "Vì Nam đi bơi",
        ],
        answer: 1,
        hint: "Chú ý cụm từ sau 'because'.",
        explain: "'because he wants to speak well' = vì bạn ấy muốn nói giỏi.",
      },
      {
        id: "g5e2-5",
        prompt: "'Don't ride your bike too fast!' là lời khuyên gì?",
        visual: "🚲⚠️",
        speakText: "Don't ride your bike too fast!",
        options: [
          "Hãy đạp xe thật nhanh!",
          "Đừng đạp xe quá nhanh!",
          "Hãy đi bộ đến trường!",
          "Hãy mua xe đạp mới!",
        ],
        answer: 1,
        hint: "'Don't' = đừng làm gì đó.",
        explain: "Don't ride your bike too fast! = Đừng đạp xe quá nhanh!",
      },
    ],
  },

  // ==== EXTRA LESSONS (2 more Math + 2 more English per grade = 40 total) ====

  // GRADE 1 EXTRA
  {
    id: "g1-math-3",
    grade: 1,
    subject: "math",
    title: "Phép cộng & trừ trong phạm vi 20",
    shortDesc: "Tập tính nhẩm qua 10 và giải toán lời văn trong phạm vi 20.",
    icon: "➕",
    questions: [],
  },
  {
    id: "g1-math-4",
    grade: 1,
    subject: "math",
    title: "Số tròn chục & Đo độ dài cm",
    shortDesc: "Làm quen số tròn chục (10, 20… 90) và đọc độ dài bằng xăng-ti-mét.",
    icon: "📏",
    questions: [],
  },
  {
    id: "g1-eng-3",
    grade: 1,
    subject: "english",
    title: "Body Parts & Classroom (Cơ thể & Lớp học)",
    shortDesc: "Học từ vựng bộ phận cơ thể và đồ vật quen thuộc trong lớp.",
    icon: "✋",
    questions: [],
  },
  {
    id: "g1-eng-4",
    grade: 1,
    subject: "english",
    title: "Fruits & Nature (Trái cây & Thiên nhiên)",
    shortDesc: "Nhận biết tên các loại trái cây ngon và sự vật thiên nhiên.",
    icon: "🍓",
    questions: [],
  },

  // GRADE 2 EXTRA
  {
    id: "g2-math-3",
    grade: 2,
    subject: "math",
    title: "Phép chia 2, 5 & Xem lịch",
    shortDesc: "Thành thạo chia đều cho 2, 5 và nhớ ngày tháng trong tuần.",
    icon: "📅",
    questions: [],
  },
  {
    id: "g2-math-4",
    grade: 2,
    subject: "math",
    title: "Số trong phạm vi 1000 & Ki-lô-gam, Lít",
    shortDesc: "Cộng trừ số có 3 chữ số đơn giản và làm quen đơn vị kg, lít.",
    icon: "⚖️",
    questions: [],
  },
  {
    id: "g2-eng-3",
    grade: 2,
    subject: "english",
    title: "Clothes & Shapes (Quần áo & Hình khối)",
    shortDesc: "Gọi tên trang phục hằng ngày và các hình học cơ bản.",
    icon: "👕",
    questions: [],
  },
  {
    id: "g2-eng-4",
    grade: 2,
    subject: "english",
    title: "Pets & Rooms (Thú cưng & Các phòng)",
    shortDesc: "Từ vựng về thú cưng đáng yêu và các phòng trong ngôi nhà.",
    icon: "🏠",
    questions: [],
  },

  // GRADE 3 EXTRA
  {
    id: "g3-math-3",
    grade: 3,
    subject: "math",
    title: "Diện tích & Số có 4 chữ số",
    shortDesc: "Tính diện tích hình vuông, hình chữ nhật và so sánh số lớn.",
    icon: "⬛",
    questions: [],
  },
  {
    id: "g3-math-4",
    grade: 3,
    subject: "math",
    title: "Giảm đi một số lần & Tiền Việt Nam",
    shortDesc: "Giải nhanh bài toán mua sắm, tính tiền thừa và gấp/giảm số lần.",
    icon: "💰",
    questions: [],
  },
  {
    id: "g3-eng-3",
    grade: 3,
    subject: "english",
    title: "Jobs & Places (Nghề nghiệp & Địa điểm)",
    shortDesc: "Học tên các nghề nghiệp và địa điểm quen thuộc quanh em.",
    icon: "🏥",
    questions: [],
  },
  {
    id: "g3-eng-4",
    grade: 3,
    subject: "english",
    title: "Numbers 11–100 & Seasons (Số lớn & Mùa)",
    shortDesc: "Ghi nhớ các số tròn chục đến 100 và 4 mùa trong năm.",
    icon: "🍂",
    questions: [],
  },

  // GRADE 4 EXTRA
  {
    id: "g4-math-3",
    grade: 4,
    subject: "math",
    title: "Nhân chia số có nhiều chữ số",
    shortDesc: "Rèn phép nhân, phép chia hết và chia có dư thật chắc chắn.",
    icon: "✖️",
    questions: [],
  },
  {
    id: "g4-math-4",
    grade: 4,
    subject: "math",
    title: "Góc, Thời gian & Toán Tổng – Hiệu",
    shortDesc: "Phân biệt góc nhọn/vuông/tù và giải bài toán tổng – hiệu.",
    icon: "🧭",
    questions: [],
  },
  {
    id: "g4-eng-3",
    grade: 4,
    subject: "english",
    title: "Daily Routines & Adjectives (Sinh hoạt & Tính từ)",
    shortDesc: "Kể về thời gian biểu mỗi ngày và tính từ miêu tả.",
    icon: "⏰",
    questions: [],
  },
  {
    id: "g4-eng-4",
    grade: 4,
    subject: "english",
    title: "Wild Animals & Comparisons (So sánh hơn)",
    shortDesc: "Khám phá động vật hoang dã và cấu trúc so sánh hơn.",
    icon: "🦒",
    questions: [],
  },

  // GRADE 5 EXTRA
  {
    id: "g5-math-3",
    grade: 5,
    subject: "math",
    title: "Nhân chia thập phân & Đổi đơn vị đo",
    shortDesc: "Nhẩm nhanh với 10, 100, 0,1 và đổi đơn vị đo dạng thập phân.",
    icon: "🔢",
    questions: [],
  },
  {
    id: "g5-math-4",
    grade: 5,
    subject: "math",
    title: "Hình hộp chữ nhật & Toán Tỉ số",
    shortDesc: "Thể tích hình hộp chữ nhật, diện tích và bài toán tỉ số.",
    icon: "📦",
    questions: [],
  },
  {
    id: "g5-eng-3",
    grade: 5,
    subject: "english",
    title: "Health & Healthy Habits (Sức khỏe)",
    shortDesc: "Từ vựng về sức khỏe và lời khuyên giữ cơ thể khỏe mạnh.",
    icon: "🍎",
    questions: [],
  },
  {
    id: "g5-eng-4",
    grade: 5,
    subject: "english",
    title: "Festivals, Travel & Prepositions (Lễ hội & Du lịch)",
    shortDesc: "Nói về lễ hội, du lịch và các giới từ chỉ vị trí.",
    icon: "🎆",
    questions: [],
  },
];

// Procedural Math Generator so kids can practice endlessly without memorizing
function generateRandomMathQuiz(grade) {
  const questions = [];
  const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
  const buildNumericOptions = (correct, spread = 4) => {
    const set = new Set([correct]);
    while (set.size < 4) {
      const delta = randInt(1, spread) * (Math.random() < 0.5 ? 1 : -1);
      const candidate = correct + delta;
      if (candidate >= 0) set.add(candidate);
    }
    const arr = Array.from(set).sort(() => Math.random() - 0.5);
    const options = arr.map(String);
    return { options, answer: options.indexOf(String(correct)) };
  };

  for (let i = 0; i < 6; i++) {
    let prompt, visual, correct, hint, explain, spread = 4;
    if (grade === 1) {
      if (i % 2 === 0) {
        const a = randInt(1, 5);
        const b = randInt(1, 5);
        correct = a + b;
        prompt = `${a} + ${b} = ?`;
        visual = `${"⭐".repeat(a)}  +  ${"⭐".repeat(b)}`;
        hint = `Đếm thêm ${b} sau số ${a} nhé!`;
        explain = `${a} + ${b} = ${correct}.`;
      } else {
        const a = randInt(4, 10);
        const b = randInt(1, a - 1);
        correct = a - b;
        prompt = `${a} − ${b} = ?`;
        visual = `${a}  −  ${b}  =  ?`;
        hint = `Lấy ${a} bớt đi ${b}.`;
        explain = `${a} − ${b} = ${correct}.`;
      }
    } else if (grade === 2) {
      if (i % 3 === 0) {
        const a = randInt(12, 48);
        const b = randInt(11, 39);
        correct = a + b;
        prompt = `${a} + ${b} = ?`;
        visual = `${a} + ${b}`;
        hint = "Cộng hàng đơn vị trước, rồi cộng hàng chục.";
        explain = `${a} + ${b} = ${correct}.`;
        spread = 8;
      } else if (i % 3 === 1) {
        const a = randInt(35, 89);
        const b = randInt(12, 34);
        correct = a - b;
        prompt = `${a} − ${b} = ?`;
        visual = `${a} − ${b}`;
        hint = "Trừ hàng đơn vị trước, nhớ mượn nếu cần.";
        explain = `${a} − ${b} = ${correct}.`;
        spread = 8;
      } else {
        const base = Math.random() < 0.5 ? 2 : 5;
        const b = randInt(2, 9);
        correct = base * b;
        prompt = `${base} × ${b} = ?`;
        visual = `${base} × ${b}`;
        hint = `Nhẩm bảng nhân ${base}!`;
        explain = `${base} × ${b} = ${correct}.`;
        spread = 5;
      }
    } else if (grade === 3) {
      if (i % 2 === 0) {
        const a = randInt(4, 9);
        const b = randInt(3, 9);
        correct = a * b;
        prompt = `${a} × ${b} = ?`;
        visual = `${a} × ${b}`;
        hint = `Nhẩm bảng nhân ${a} nhé!`;
        explain = `${a} × ${b} = ${correct}.`;
        spread = 7;
      } else {
        const b = randInt(3, 9);
        const q = randInt(3, 9);
        const a = b * q;
        correct = q;
        prompt = `${a} ÷ ${b} = ?`;
        visual = `${a} ÷ ${b}`;
        hint = `${b} nhân mấy bằng ${a}?`;
        explain = `${a} ÷ ${b} = ${correct} (vì ${b} × ${correct} = ${a}).`;
      }
    } else if (grade === 4) {
      if (i % 2 === 0) {
        const a = randInt(12, 35);
        const b = randInt(3, 9);
        correct = a * b;
        prompt = `${a} × ${b} = ?`;
        visual = `${a} × ${b}`;
        hint = `Tách ${a} thành hàng chục và đơn vị để nhân nhẩm.`;
        explain = `${a} × ${b} = ${correct}.`;
        spread = 12;
      } else {
        const den = randInt(5, 12);
        const n1 = randInt(1, Math.floor(den / 2));
        const n2 = randInt(1, den - n1);
        const opts = [
          `${n1 + n2}/${den}`,
          `${n1 + n2}/${den * 2}`,
          `${Math.max(1, n1 + n2 - 1)}/${den}`,
          `${n1 + n2 + 1}/${den}`,
        ].sort(() => Math.random() - 0.5);
        questions.push({
          id: `rand-g4-${i}-${Date.now()}`,
          prompt: `Tính tổng hai phân số: ${n1}/${den} + ${n2}/${den} = ?`,
          visual: `${n1}/${den}  +  ${n2}/${den}`,
          options: opts,
          answer: opts.indexOf(`${n1 + n2}/${den}`),
          hint: "Cùng mẫu số: cộng tử số, giữ nguyên mẫu số.",
          explain: `${n1}/${den} + ${n2}/${den} = ${n1 + n2}/${den}.`,
        });
        continue;
      }
    } else {
      // Grade 5
      if (i % 2 === 0) {
        const pctChoices = [10, 20, 25, 50];
        const pct = pctChoices[randInt(0, pctChoices.length - 1)];
        const mult = pct === 25 ? 4 : pct === 20 ? 5 : pct === 10 ? 10 : 2;
        const base = mult * randInt(4, 25);
        correct = (base * pct) / 100;
        prompt = `Tìm ${pct}% của ${base}:`;
        visual = `${pct}% × ${base}`;
        hint = `${pct}% tương ứng với chia cho ${mult}.`;
        explain = `${pct}% của ${base} = ${base} ÷ ${mult} = ${correct}.`;
        spread = 8;
      } else {
        const v = randInt(3, 8) * 10;
        const t = randInt(2, 5);
        correct = v * t;
        prompt = `Một xe đi với vận tốc ${v} km/giờ trong ${t} giờ. Quãng đường là bao nhiêu km?`;
        visual = `v = ${v} km/h · t = ${t} giờ`;
        hint = "Quãng đường = vận tốc × thời gian.";
        explain = `${v} × ${t} = ${correct} (km).`;
        spread = 20;
      }
    }

    const built = buildNumericOptions(correct, spread);
    questions.push({
      id: `rand-g${grade}-${i}-${Date.now()}`,
      prompt,
      visual,
      options: built.options,
      answer: built.answer,
      hint,
      explain,
    });
  }

  return {
    id: `random-math-g${grade}`,
    grade,
    subject: "math",
    title: `Luyện tập nhanh Toán Lớp ${grade}`,
    shortDesc: "Bộ 6 câu hỏi sinh ngẫu nhiên mới mỗi lần làm!",
    icon: "🎲",
    isRandom: true,
    questions,
  };
}

const INITIAL_STUDENTS = [];

const INITIAL_SUBMISSIONS = [];

const INITIAL_ASSIGNMENTS = [];

const INITIAL_TEACHER_NOTES = {};
