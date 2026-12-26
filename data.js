// 日食月食よみの問題を作る（ブラウザと node の両方で使う）。
// 中身は、国立天文台 暦計算室「こよみ用語解説」の「日食」「月食」のページに書いてあることだけ（2026-12-03 に読んだ。要点は共有フォルダ games/shoku-research.md）。
// 次の日食・月食の日付の予報は古くなるので出さない。月の満ち欠け（tsuki-katachi）・潮（shio-yomi）とは重ねない。月食の色はページに無いので扱わない。
// 1問は、手がかり（説明・見え方・起こるわけ）から日食・月食の名前（7つ）を選ぶ（正解したら2段目「どんな並び・影？」）か、
// 日食・月食の決まりの問いに答える。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS・言い回し・まちがいの選び肢は、足すだけでも過去の日の問題が変わる（選ぶ範囲が変わるため）。公開したあとは変えず、変えるときは qa/run.mjs の PINS を作り直して PR に理由を書く。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    nisshoku: ["国立天文台 暦計算室「こよみ用語解説 日食」", "https://eco.mtk.nao.ac.jp/koyomi/faq/solar_eclipse.html"],
    gesshoku: ["国立天文台 暦計算室「こよみ用語解説 月食」", "https://eco.mtk.nao.ac.jp/koyomi/faq/lunar_eclipse.html"],
  };

  // 1段目の答えになる日食・月食（7つ）
  const TERMS = ["皆既日食", "金環日食", "部分日食", "金環皆既日食", "皆既月食", "部分月食", "半影月食"];
  // まぎらわしい相手（むずかしいは必ず選び肢に入れる）
  const PAIR = { 0: 1, 1: 0, 2: 5, 3: 1, 4: 5, 5: 4, 6: 5 };

  // 2段目「どんな並び・影？」の4つ。名前と sub に1段目の答えの言葉を書かない
  const GROUPS = {
    tsukihon: { name: "新月のころ・月の本影の中から見る", sub: "中心食帯の中" },
    tsukihan: { name: "新月のころ・月の半影の中から見る", sub: "中心食帯の外" },
    chikyuhon: { name: "満月のころ・月が地球の本影に入る", sub: "月が欠けて見える" },
    chikyuhan: { name: "満月のころ・月が地球の半影に入るだけ", sub: "少し暗くなるだけ" },
  };
  const GRP_WHY = {
    tsukihon: "日食は朔（新月）のころに起こります。月の本影に入るところでは、中心食（皆既または金環）が見られます。",
    tsukihan: "日食は朔（新月）のころに起こります。月の半影に入るところ（中心食帯の外）では、部分日食が見られます。",
    chikyuhon: "月食のときは必ず満月です。月が地球の本影に入ると部分月食、月全体が本影に入ると皆既月食です。",
    chikyuhan: "月食のときは必ず満月です。月が地球の半影に入るだけだと半影月食で、ちょっと暗く見える程度です。",
  };
  const GK = Object.keys(GROUPS);
  const GOF = { 0: "tsukihon", 1: "tsukihon", 2: "tsukihan", 3: "tsukihon", 4: "chikyuhon", 5: "chikyuhon", 6: "chikyuhan" };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  // part:wrongByRank:begin（shared-workflows の template/parts/data/wrongByRank.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function wrongByRank(R, ans, pool, n) { const u = [...new Set(pool)].filter((v) => v !== ans), lo = u.filter((v) => v < ans), hi = u.filter((v) => v > ans); if (lo.length + hi.length < n) return pickN(R, u, n); const a = Math.max(0, n - hi.length), b = Math.min(n, lo.length), r = a + Math.floor(R() * (b - a + 1)); return [...pickN(R, lo, r), ...pickN(R, hi, n - r)]; }
  // part:wrongByRank:end
  // part:freshTag:begin（shared-workflows の template/parts/data/freshTag.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function freshTag(tag, from) { const m = /\|(\d{4}-\d\d-\d\d):/.exec(String(tag || "")); return !m || m[1] >= from; }
  // part:freshTag:end
  // 数の選び肢は、2026-12-24 以降の日と練習だけ「正解より小さい選び肢の数」をどれも同じ割合にする（正解がいつも大きさの真ん中、をなくす。過去の日の問題は変えない）
  let FRESH = false, CUE = false; // CUE：2026-12-28 以降の日と練習だけ「でも」「必ず」などの言葉を、まちがいの選び肢にも入れる（言葉で当たらないように。過去の日は変えない）
  const numOf = (o) => { const ms = String(o).replace(/(\d),(?=\d{3})/g, "$1").match(/-?\d+(?:\.\d+)?万?/g); return ms && ms.length === 1 ? parseFloat(ms[0]) * (ms[0].endsWith("万") ? 1e4 : 1) : NaN; };
  function wrongOf(R, ans, ws, n) {
    const u = [...new Set(ws)].filter((x) => x !== ans), byNum = new Map(u.map((x) => [numOf(x), x]));
    if (!FRESH || typeof ans !== "string" || !Number.isFinite(numOf(ans)) || byNum.has(NaN) || byNum.size !== u.length || byNum.size < n || byNum.has(numOf(ans))) return pickN(R, ws, n);
    return wrongByRank(R, numOf(ans), [...byNum.keys()], n).map((v) => byNum.get(v));
  }
  const MEDIA = { setsumei: "説明", mikata: "見え方", riyu: "起こるわけ", fact: "日食・月食の決まり" };

  // 言葉の選び肢：やさしいは3つ、ふつう・むずかしいは4つ。むずかしいはまぎらわしい相手（PAIR）を必ず入れる
  // 皆既日食・金環日食が答えのときは、金環皆既日食を選び肢に入れない（場所によっては皆既にも金環にもなるので、答えが2つになる）
  function distract(R, a, lv) {
    const all = TERMS.map((_, i) => i).filter((i) => i !== a && !(a <= 1 && i === 3));
    if (lv === 0) return pickN(R, all, 2);
    if (lv === 2) { const p = PAIR[a]; return [p, ...pickN(R, all.filter((i) => i !== p), 2)]; }
    return pickN(R, all, 3);
  }
  // 言葉を選ぶ問題。st：答えの番号（TERMS）、sit：問いの言い方、col：MEDIA の名前
  function act(st, sit, col) {
    return (R, lv) => {
      const si = ri(R, 0, sit.length - 1), ds = distract(R, st, lv);
      return { type: "act", media: MEDIA[col], q: sit[si], opts: shuffle(R, [st, ...ds]).map((i) => TERMS[i]), ans: TERMS[st], rev: false, v: `${si}:${ds.join(".")}` };
    };
  }
  // A：日食・月食の名前を答える問題。two：2段目（どんな並び・影？）を出すか。手がかりが影の種類を言ってしまう問題は出さない
  const A = (id, lv, st, col, name, look, key, why, sit, two = true) =>
    ({ id, lv, a: st, ans: TERMS[st], grp: two ? GOF[st] : null, col, name, look, key, why, src: [st < 4 ? "nisshoku" : "gesshoku"], make: act(st, sit, col) });
  const Q = (c) => [`${c}。これは？`, `「${c}」。どれ？`, `${c}。当てはまるのは？`, `${c}。何という？`];

  // 決まりの問題。ans：答え、ws：まちがいの選び肢の候補（やさしいは2つ、ほかは3つ使う）、sit：問いの言い方、s：出典
  // more：数の選び肢で、正解が大きさの真ん中ばかりにならないよう足した候補（2026-12-24 以降の日と練習だけ使う。過去の日の問題は変えない）
  function fact(sit, ans, ws, more = [], cue = []) {
    return (R, lv) => {
      const all = (FRESH ? ws.concat(more) : ws).concat(CUE ? cue : []), si = ri(R, 0, sit.length - 1), ds = wrongOf(R, ans, all, lv === 0 ? 2 : 3);
      return { type: "fact", media: MEDIA.fact, q: sit[si], opts: shuffle(R, [ans, ...ds]), ans, rev: false, v: `${si}:${ds.map((d) => all.indexOf(d)).join(".")}` };
    };
  }
  const F = (id, lv, s, name, look, key, why, sit, ans, ws, more, cue) => ({ id, lv, a: -1, ans, grp: null, col: "fact", name, look, key, why, src: [s], make: fact(sit, ans, ws, more, cue) });
  const WN = "国立天文台「日食」のページでは、", WG = "国立天文台「月食」のページでは、";

  const KINDS = [
    // ---- やさしい ----
    A("kn1", 0, 0, "setsumei", "完全に隠れる：皆既日食", "「皆既」は、全部という意味です。", "皆既日食は、太陽が月に完全に隠れる日食です。",
      WN + "月が地球に近いと、太陽が月に完全に隠れる皆既日食になるとしています。", Q("太陽が月に完全に隠れる")),
    A("kr1", 0, 1, "setsumei", "リングが残る：金環日食", "「環」は、輪のことです。", "金環日食は、太陽がリング状に残る日食です。",
      WN + "月が地球から遠いと、太陽が完全に隠れずリング状に残る金環日食になるとしています。", Q("太陽が完全に隠れず、リング状に残る")),
    A("gk1", 0, 4, "setsumei", "月全体が本影へ：皆既月食", "月が全部、影に入ります。", "月全体が地球の本影に入ると、皆既月食です。",
      WG + "月全体が地球の本影に入る場合は皆既月食としています。", Q("月全体が地球の本影に入る"), false),
    A("gb1", 0, 5, "setsumei", "本影に入る：部分月食", "月の一部が欠けて見えます。", "月が地球の本影に入ると部分月食、全体が入ると皆既月食です。",
      WG + "月が地球の本影に入ると部分月食、月全体が本影に入る場合は皆既月食としています。", Q("月の一部だけが、地球の本影に入る"), false),
    A("gh1", 0, 6, "setsumei", "半影に入る：半影月食", "名前に影の種類が入ります。", "月が地球の半影に入るだけだと、半影月食です。",
      WG + "月が地球の半影に入ると半影月食としています。", Q("月が地球の半影に入るだけ"), false),
    // ---- ふつう ----
    A("kn2", 1, 0, "riyu", "中心食で月が近い：皆既日食", "月が大きく見えるときです。", "中心食のうち、月が地球に近いと皆既日食、遠いと金環日食です。",
      WN + "同じ中心食でも、月が地球に近い場合は皆既日食になるとしています。", Q("中心食のうち、月が地球に近いとき")),
    A("kr2", 1, 1, "riyu", "中心食で月が遠い：金環日食", "月が小さく見えるときです。", "中心食のうち、月が地球に近いと皆既日食、遠いと金環日食です。",
      WN + "月が地球から遠い場合は、太陽が完全に隠れずにリング状に残る金環日食になるとしています。", Q("中心食のうち、月が地球から遠いとき")),
    A("bn1", 1, 2, "mikata", "中心食帯の外：部分日食", "太陽の一部が欠けて見えます。", "中心食帯の外の地点では、部分日食になります。",
      WN + "中心食帯以外の地点では部分日食になるとしています。", Q("中心食帯の外の地点で見える日食"), false),
    A("bn2", 1, 2, "mikata", "月の半影に入る：部分日食", "太陽の一部が欠けて見えます。", "月の本影に入るところでは中心食、半影に入るところでは部分日食です。",
      WN + "月の半影に入るところでは部分日食が見られるとしています。", Q("月の半影に入るところで見える日食"), false),
    A("gh2", 1, 6, "mikata", "気付きにくい：半影月食", "月がちょっと暗くなるだけです。", "半影月食は、月がちょっと暗く見える程度で、気付きにくい月食です。",
      WG + "半影月食は月がちょっと暗く見える程度で、よく見ないと気付かないとしています。", Q("月がちょっと暗く見える程度で、よく見ないと気付かない")),
    F("shingetsu", 1, "nisshoku", "日食は新月のころ", "太陽と月が同じ方向です。", "日食は朔（新月）のころ、月食は満月のときに起こります。",
      WN + "朔（新月）も太陽と月が同じ方向になる現象で、軌道の交点付近で朔になると日食がおこるとしています。",
      ["日食が起こるのは、月がどの形のころ？", "日食のとき、月はどの形のころ？", "日食が起こりうるのは、月が何のころ？"], "新月", ["満月", "上弦の月", "下弦の月", "三日月"]),
    F("mangetsu", 1, "gesshoku", "月食は必ず満月", "地球をはさんで太陽の反対です。", "日食は朔（新月）のころ、月食は満月のときに起こります。",
      WG + "月食のときは必ず満月としています。",
      ["月食のとき、月はどの形？", "月食が起こるのは、月がどの形のとき？", "月食の夜の月は、どの形？"], "満月", ["新月", "上弦の月", "下弦の月", "三日月"]),
    F("kakusu", 1, "nisshoku", "日食で太陽を隠すのは月", "地球と太陽の間にあります。", "日食は、太陽が月に覆い隠される現象です。",
      WN + "太陽と月が地球から見てほぼ一直線に並び、太陽が月に覆い隠される現象を日食としています。",
      ["日食のとき、太陽を隠しているのは？", "日食で、太陽を覆うものは？", "日食は、太陽が何に隠される？"], "月", ["地球", "雲", "金星", "地球の影"]),
    F("kage", 1, "gesshoku", "月食は地球の影", "わたしたちの星の影です。", "月食は、月が地球の作る影に入って欠けて見える現象です。",
      WG + "月が地球の作る影の中に入ると、太陽の光がさえぎられ、欠けたように見えるとしています。",
      ["月食で、月が入るのは何の影？", "月食のとき、月を暗くしているのは？", "月食は、月が何の影に入って起こる？"], "地球の影", ["太陽の影", "月自身の影", "雲の影", "金星の影"]),
    F("doko", 1, "gesshoku", "月食は月が見えればどこでも", "日食とはちがいます。", "月食は、月が昇っていればどこからでも同じように見えます。",
      WG + "月食は月が昇っていればどこからでも同じように見えるとしています。",
      ["月食が見えるのは、どこから？", "月食を見られる場所は？", "月食は、どこにいれば見える？"], "月が昇っていればどこからでも", ["中心食帯の中にいる所だけ", "月の本影に入っている所だけ", "赤道に近い国の中だけ", "太陽が出ている昼の側だけ"], undefined, ["太陽が出ている昼の側ならどこからでも", "月の本影の下ならどこからでも", "赤道より北ならどこからでも"]),
    F("hikari", 1, "gesshoku", "月は太陽の光で光る", "自分では光りません。", "月は太陽の光を反射して光っています。",
      WG + "月は太陽の光を反射して光っているとしています。",
      ["月が光って見えるのは、なぜ？", "月の光は、どこから来ている？", "月が明るく見えるわけは？"], "太陽の光を反射しているから", ["自分で燃えているから", "地球の光を出しているから", "星の光を集めているから", "月の中に火山があるから"]),
    // ---- むずかしい ----
    A("kk1", 2, 3, "setsumei", "場所で変わる：金環皆既日食", "2つの名前がくっついています。", "微妙な位置だと、場所によって金環にも皆既にもなる金環皆既日食になります。",
      WN + "微妙な位置関係では、地球上の位置によって金環日食にも皆既日食にもなる金環皆既日食になるとしています。", Q("地球上の場所によって、金環にも皆既にもなる")),
    A("kn3", 2, 0, "mikata", "中心食帯で全部隠れる：皆既日食", "月が地球に近いときです。", "中心食帯の中では中心食（皆既または金環）が見られます。",
      WN + "中心食帯では中心食（皆既または金環）が見え、月が近いと太陽が完全に隠れるとしています。", Q("中心食帯の中で、太陽がすっかり見えなくなる"), false),
    A("kr3", 2, 1, "mikata", "中心食帯で輪が残る：金環日食", "月が地球から遠いときです。", "中心食帯の中では中心食（皆既または金環）が見られます。",
      WN + "中心食帯では中心食が見え、月が遠いと太陽がリング状に残る金環日食になるとしています。", Q("中心食帯の中で、太陽が輪のように残る"), false),
    A("gb2", 2, 5, "setsumei", "全部は入らない：部分月食", "全部ではありません。", "月が地球の本影に入ると部分月食、全体が入ると皆既月食です。",
      WG + "月が地球の本影に入ると部分月食、月全体が本影に入る場合は皆既月食としています。", Q("満月が地球の本影に入るが、全体までは入らない"), false),
    A("gk2", 2, 4, "mikata", "全部が影の中：皆既月食", "全部という意味の言葉です。", "月全体が地球の本影に入ると、皆既月食です。",
      WG + "月全体が地球の本影に入る場合は皆既月食としています。", Q("満月がまるごと、地球の濃い影にすっぽり入る")),
    A("bn3", 2, 2, "riyu", "本影からはずれた所：部分日食", "太陽の一部が欠けます。", "月の本影に入るところでは中心食、半影に入るところでは部分日食です。",
      WN + "月の本影に入るところでは中心食が、それ以外の地点では部分日食になるとしています。", Q("月の本影からはずれた地点で見える日食")),
    F("katamuki", 2, "nisshoku", "月の軌道は5.1度ほど傾く", "10度より小さいです。", "月の軌道は太陽（地球）の軌道に対して5.1度ほど傾いています。",
      WN + "月の軌道は太陽（地球）の軌道に対して5.1度ほど傾いているため、朔のたびに日食がおこるわけではないとしています。",
      ["月の軌道は、太陽（地球）の軌道に対して何度ほど傾いている？", "月の通り道の傾きは、どれくらい？", "月の軌道の傾きは、およそ何度？"], "5.1度ほど", ["0度", "1.5度ほど", "23.4度ほど", "45度ほど", "90度"], ["0.5度ほど", "3度ほど"]),
    F("maitsuki", 2, "nisshoku", "新月のたびには起こらない", "通り道どうしの関係です。", "月の軌道が傾いているので、朔（新月）のたびに日食が起こるわけではありません。",
      WN + "月の軌道は太陽（地球）の軌道に対して傾いているため、朔のたびに日食がおこるわけではないとしています。",
      ["新月のたびに日食が起こらないのは、なぜ？", "日食が毎月は起こらないわけは？", "朔のたびに日食にならないのは、なぜ？"], "月の軌道が傾いているから", ["月が地球から遠すぎるから", "新月は昼に見えないから", "太陽が小さすぎるから", "雲が太陽を隠すから"]),
    F("kosaten", 2, "nisshoku", "軌道の交点付近の朔で起こる", "2つの通り道が交わる所です。", "日食は、2つの軌道の交点付近で朔（新月）になったときに起こります。",
      WN + "2つの軌道の交点付近で朔となった場合に日食がおこるとしています。",
      ["日食が起こるのは、朔がどこの付近のとき？", "どんなときの朔に、日食が起こる？", "日食になる朔は、月がどこにあるとき？"], "2つの軌道の交点付近", ["月が地球からいちばん遠いとき", "月が地球にいちばん近いとき", "満月の次の日", "夏至のころ"]),
    F("chushin", 2, "nisshoku", "中心食は皆既か金環", "中心食帯で見えます。", "月の本影に入るところでは、中心食（皆既または金環）が見られます。",
      WN + "中心食帯では中心食（皆既または金環食）を見ることができるとしています。",
      ["「中心食」に入るのは、どれ？", "中心食とは、どの日食のこと？", "中心食帯で見えるのは？"], "皆既日食か金環日食", ["部分日食だけ", "皆既月食", "半影月食", "部分日食と部分月食"]),
    F("honei", 2, "nisshoku", "中心食は月の本影の中", "濃いほうの影です。", "月の本影に入るところでは中心食、半影に入るところでは部分日食です。",
      WN + "月の本影に入るところでは中心食が、半影に入るところでは部分日食が見られるとしています。",
      ["中心食が見えるのは、どこに入るところ？", "皆既日食や金環日食が見える場所は？", "中心食帯は、何に入る場所？"], "月の本影", ["月の半影", "地球の本影", "地球の半影", "太陽の影"]),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv) => KINDS.filter((k) => k.lv === lv).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "kn1|2026-12-03:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    FRESH = freshTag(tag, "2026-12-24"); CUE = freshTag(tag, "2026-12-28");
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: k.grp ? GRP_WHY[k.grp] : "", src: k.src.map((s) => SRC[s]), ...p };
  }
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // 上級が前の日の上級と同じ種類にならないようにする（2026-12-22 ブラッシュアップ。上級の38〜56%が前の日と同じ種類だった）。
  // HARD_FROM 以降の日だけ：今日のむずかしい1問を「前の日の上級に出た種類」から選び（上級から外れる）、上級3問は前の日の上級に出ていない種類から先に選ぶ。
  // HARD_FROM より前の日は、これまでの選び方のまま（過去の日の問題を変えない）。前の日の上級は HARD_FROM から順に求めて覚える
  const HARD_FROM = "2026-12-26", hardMemo = new Map();
  const isNew = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= HARD_FROM;
  const dayBefore = (date) => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);
  function oldDaily(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), h = pickN(R, kindsOf(2), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  function oldHard(date) {
    const dh = oldDaily(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2).filter((x) => x !== dh), 3);
    return h;
  }
  // 今日のむずかしい1問（前の日の上級の種類から）と、今日の上級3問（前の日の上級に出ていない種類から先に）
  const newDh = (date, pv) => pickN(rng(seedOf("dh:" + date)), pv, 1)[0];
  const newHard = (date, pv, dh) => {
    const R = rng(seedOf("hard:" + date)), pool = kindsOf(2).filter((x) => x !== dh);
    return [...pickN(R, pool.filter((x) => !pv.includes(x)), 3), ...pickN(R, pool.filter((x) => pv.includes(x)), 3)].slice(0, 3);
  };
  // 上級の種類（前の日から順に求める。深い再帰にしないよう、まだ覚えていない日を HARD_FROM の側へたどってから順に進める）
  function hardKinds(date) {
    if (!isNew(date)) return oldHard(date);
    if (!hardMemo.has(date)) {
      const todo = []; let d = date;
      while (isNew(d) && !hardMemo.has(d)) { todo.push(d); d = dayBefore(d); }
      let pv = isNew(d) ? hardMemo.get(d) : oldHard(d);
      for (let i = todo.length - 1; i >= 0; i--) { pv = newHard(todo[i], pv, newDh(todo[i], pv)); hardMemo.set(todo[i], pv); }
    }
    return hardMemo.get(date);
  }
  function dailyTags(date) {
    if (!isNew(date)) return oldDaily(date);
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0), 2), n = pickN(R, kindsOf(1), 2), pv = hardKinds(dayBefore(date));
    return [...e, ...n, newDh(date, pv)].map((id, i) => `${id}|${date}:d${i}`);
  }
  function hardTags(date) { return hardKinds(date).map((id, i) => `${id}|${date}:h${i}`); }

  const NGS = { KINDS, BY, GROUPS, GRP_WHY, LV, SRC, TERMS, ORGS: TERMS, PAIR, MEDIA, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = NGS; else root.NGS = NGS;
})(typeof self !== "undefined" ? self : this);
