/* Quick bar calculator & converter: one line of text → an answer, as you type (renderer/quick.js shows it).
     evaluate(text, opts) → null | { kind, text, detail, copy, value? }
       kind    'math' | 'unit' | 'currency' | 'time' | 'date'
       text    the answer as shown ('3.10686 mi', '5,770.12 PHP', '6:00 AM')
       detail  one line under it ('5 km = 3.10686 mi', 'Fri, Dec 4 · Manila (GMT+8) · 3:00 PM Thu in PST')
       copy    what Enter puts on the clipboard: what you'd type into a field. Numbers bare, no grouping commas and no
               unit ('3.10686', '5770.12'); times and dates as shown ('6:00 AM', 'Thu, Mar 4, 2027').
               null = nothing to copy (no exchange rates yet).
   opts: { now (ms), localZone (IANA; default: this computer's), hour12, rates ({ base, rates, date, at } from
           src/rates.js), ratesPending, currency (false: no currency answers), home ('PHP'), region ('PH') }
   Pure: no network, no clock of its own, no eval or Function constructor (a real tokenizer + recursive-descent parser).
   Never throws: anything it doesn't understand is null.
   The same file runs in the notch page (window.NotchCalc) and in Node (tests): it lives in renderer/ because the
   packaged app compiles src/ to bytecode (build/dist-protected.js), which a page can't load. */
(function (root, factory) {
  const C = factory();
  if (typeof module === 'object' && module.exports) module.exports = C;
  else root.NotchCalc = C;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  /* ---------- numbers out ---------- */
  const group = (int) => int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  /* x → '1,234.5' (grouped) or '1234.5' (plain). sig: significant digits kept; dec: most decimals shown.
     Huge / tiny numbers go to e-notation; safe integers stay exact. */
  function fmt(x, { sig = 12, dec = 10, grouped = true } = {}) {
    if (!Number.isFinite(x)) return null;
    if (x === 0) return '0';
    const a = Math.abs(x);
    if (Number.isSafeInteger(x) && a < 1e21) return grouped ? (x < 0 ? '-' : '') + group(String(a)) : String(x);
    if (a >= 1e15 || a < 1e-9) {
      const [m, e] = x.toExponential(Math.min(sig, 12) - 1).split('e');
      return `${m.includes('.') ? m.replace(/\.?0+$/, '') : m}e${e.replace('+', '')}`;
    }
    const v = Number(x.toPrecision(sig));
    // decimals: at most `dec`, and never past the `sig` significant digits (that's where float noise lives). Below 1,
    // at least a few significant digits even past `dec` (0.000000001234), at most 15 decimals.
    const lead = a < 1 ? -Math.floor(Math.log10(a)) - 1 : 0;   // zeros right after the point
    const intDigits = a >= 1 ? Math.floor(Math.log10(a)) + 1 : 0;
    const places = a >= 1 ? Math.min(dec, Math.max(0, sig - intDigits)) : Math.min(15, lead + sig, Math.max(dec, lead + Math.min(sig, 4)));
    const s = v.toFixed(places);
    let [i, f = ''] = s.split('.');
    f = f.replace(/0+$/, '');
    if (/^-?0$/.test(i) && !f) return '0';
    const neg = i.startsWith('-');
    if (neg) i = i.slice(1);
    return (neg ? '-' : '') + (grouped ? group(i) : i) + (f ? '.' + f : '');
  }
  const both = (x, o) => ({ shown: fmt(x, o), plain: fmt(x, { ...o, grouped: false }) });

  /* ---------- tokenizer ---------- */
  const NUMS = [
    [/^0x[0-9a-f]+(?![0-9a-z])/, (m) => parseInt(m.slice(2), 16), true],
    [/^0b[01]+(?![0-9a-z])/, (m) => parseInt(m.slice(2), 2), true],
    [/^\d{1,3}(?:,\d{3})+(?![\d])(?:\.\d+)?/, (m) => Number(m.replace(/,/g, ''))],   // 1,234.5: grouping, not two numbers
    [/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/, Number],
  ];
  function lexer(src) {
    let i = 0, buf = null, end = 0;
    function read() {
      while (i < src.length && /\s/.test(src[i])) i++;
      const s = i, rest = src.slice(i);
      if (!rest) return { t: 'end', s, e: s };
      for (const [re, val, special] of NUMS) {
        const m = re.exec(rest);
        if (m) { i += m[0].length; return { t: 'num', v: val(m[0]), special: !!special, s, e: i }; }
      }
      const id = /^(?:log2|log10|[a-z_]+)/.exec(rest);
      if (id) { i += id[0].length; return { t: 'id', v: id[0], s, e: i }; }
      if (rest.startsWith('**')) { i += 2; return { t: 'op', v: '^', s, e: i }; }
      if ('+-*/^%!(),'.includes(rest[0])) { i++; return { t: 'op', v: rest[0], s, e: i }; }
      return { t: 'other', v: rest[0], s, e: s };
    }
    return {
      peek: () => buf || (buf = read()),
      next() { const t = buf || read(); buf = null; if (t.t !== 'end' && t.t !== 'other') end = t.e; return t; },
      save: () => ({ i, buf, end }),
      restore(st) { ({ i, buf, end } = st); },
      get end() { return end; },
    };
  }

  /* ---------- math parser ----------
     expr    := term (('+' | '-') term)*            a + 12%  →  a × 1.12
     term    := unary (('*' | '/' | 'x' | mod | '%' | of | off | implicit) unary)*
     unary   := ('-' | '+') unary | power             -2^2 = -4
     power   := postfix ('^' unary)?                  right-associative: 2^3^2 = 2^9
     postfix := primary ('!' | '%')*                  12% (a percentage) unless an operand follows: 10 % 3 = 1
     primary := number | '(' expr ')'? | const | func '(' args ')' | func power
   Values are { v, pct }: a percentage keeps its fraction in v and the flag, so + and - can treat it as "of the left". */
  const CONSTS = { pi: Math.PI, e: Math.E, tau: 2 * Math.PI, phi: (1 + Math.sqrt(5)) / 2 };
  const fact = (n) => { if (!Number.isInteger(n) || n < 0 || n > 170) return NaN; let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  const FUNCS = {
    sqrt: [1, 1, Math.sqrt], cbrt: [1, 1, Math.cbrt], abs: [1, 1, Math.abs], floor: [1, 1, Math.floor], ceil: [1, 1, Math.ceil],
    round: [1, 2, (x, d = 0) => { const k = 10 ** d; return Math.round(x * k) / k; }],
    ln: [1, 1, Math.log], log: [1, 2, (x, b) => (b === undefined ? Math.log10(x) : Math.log(x) / Math.log(b))],
    log2: [1, 1, Math.log2], log10: [1, 1, Math.log10], exp: [1, 1, Math.exp],
    sin: [1, 1, Math.sin], cos: [1, 1, Math.cos], tan: [1, 1, Math.tan], asin: [1, 1, Math.asin], acos: [1, 1, Math.acos], atan: [1, 1, Math.atan],
    min: [1, 20, Math.min], max: [1, 20, Math.max], fact: [1, 1, fact],
  };
  const BAD = new Error('parse');
  const isOp = (t, v) => t.t === 'op' && t.v === v;
  /* parse from the start of src. whole: everything must be math; otherwise stop at the first word it doesn't know
     ('5 km' → 5, and where it stopped) */
  function parseMath(src, { whole = true } = {}) {
    const L = lexer(src);
    let ops = 0;
    const fail = () => { throw BAD; };
    const startsOperand = (t) => t.t === 'num' || isOp(t, '(') || (t.t === 'id' && t.v in CONSTS);
    const funcCall = () => { const st = L.save(); const t = L.next(); const ok = t.t === 'id' && t.v in FUNCS && isOp(L.peek(), '('); L.restore(st); return ok; };
    function expr() {
      let a = term();
      for (let t = L.peek(); isOp(t, '+') || isOp(t, '-'); t = L.peek()) {
        L.next(); const b = term(); ops++;
        const s = t.v === '+' ? 1 : -1;
        a = b.pct && !a.pct ? { v: a.v * (1 + s * b.v) } : { v: a.v + s * b.v, pct: a.pct && b.pct };
      }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const t = L.peek();
        let op = null;
        if (isOp(t, '*') || isOp(t, '/')) op = t.v;
        else if (isOp(t, '%')) op = 'mod';   // postfix() left it: an operand follows
        else if (t.t === 'id' && ['x', 'times', 'mod', 'of', 'off'].includes(t.v)) op = t.v === 'times' ? 'x' : t.v;
        else if ((isOp(t, '(') || (t.t === 'id' && t.v in CONSTS)) || funcCall()) op = 'implicit';   // 2pi, 2(3+4), 2 sqrt(9)
        if (!op) return a;
        if (op !== 'implicit') L.next();
        const b = unary(); ops++;
        if (op === '/') a = { v: a.v / b.v };
        else if (op === 'mod') a = { v: a.v % b.v };
        else if (op === 'off') a = { v: a.pct ? b.v * (1 - a.v) : b.v - a.v };   // 20% off 50 = 40
        else a = { v: a.v * b.v };                                            // *, x, of, implicit
      }
    }
    function unary() {
      const t = L.peek();
      if (isOp(t, '-') || isOp(t, '+')) { L.next(); const v = unary(); return t.v === '-' ? { v: -v.v, pct: v.pct } : v; }
      return power();
    }
    function power() {
      const b = postfix();
      if (!isOp(L.peek(), '^')) return b;
      L.next(); const x = unary(); ops++;
      return { v: Math.pow(b.v, x.v) };
    }
    function postfix() {
      let a = primary();
      for (;;) {
        const t = L.peek();
        if (isOp(t, '!')) { L.next(); a = { v: fact(a.v) }; ops++; continue; }
        if (isOp(t, '%')) {
          const st = L.save(); L.next();
          if (startsOperand(L.peek())) { L.restore(st); return a; }   // 10 % 3: modulo, term() takes it
          a = { v: a.v / 100, pct: true }; ops++; continue;
        }
        return a;
      }
    }
    function args() {   // after '(': a, b, … ')' (a missing ')' at the very end is fine: you're still typing)
      const out = [];
      if (!isOp(L.peek(), ')')) { out.push(expr().v); while (isOp(L.peek(), ',')) { L.next(); out.push(expr().v); } }
      if (isOp(L.peek(), ')')) L.next(); else if (L.peek().t !== 'end') fail();
      return out;
    }
    function primary() {
      const t = L.next();
      if (t.t === 'num') { if (t.special) ops++; return { v: t.v }; }
      if (isOp(t, '(')) {
        const v = expr();
        if (isOp(L.peek(), ')')) L.next(); else if (L.peek().t !== 'end') fail();
        return v;
      }
      if (t.t === 'id' && t.v in CONSTS) { ops++; return { v: CONSTS[t.v] }; }
      if (t.t === 'id' && t.v in FUNCS) {
        const [lo, hi, f] = FUNCS[t.v]; ops++;
        const a = isOp(L.peek(), '(') ? (L.next(), args()) : [power().v];   // sqrt(16) or sqrt 16
        if (a.length < lo || a.length > hi) fail();
        return { v: f(...a) };
      }
      return fail();
    }
    try {
      const r = expr();
      if (whole && L.peek().t !== 'end') return null;
      if (!Number.isFinite(r.v)) return null;
      return { value: r.v, pct: !!r.pct, ops, end: L.end };
    } catch (e) { if (e === BAD) return null; throw e; }
  }

  /* ---------- units ----------
     [dimension, factor to the base unit (or [toBase, fromBase] for temperatures), shown as, aliases…]
     An alias may name several units ('m': metres or minutes, 'pound': lb or GBP, 'oz': mass or fluid): the other side
     of the conversion decides. */
  const UNITS = [
    // length (m)
    ['length', 1e-9, 'nm', 'nm', 'nanometer', 'nanometers', 'nanometre', 'nanometres'],
    ['length', 1e-6, 'µm', 'µm', 'um', 'micrometer', 'micrometers', 'micron', 'microns'],
    ['length', 1e-3, 'mm', 'mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'],
    ['length', 1e-2, 'cm', 'cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres'],
    ['length', 1, 'm', 'm', 'meter', 'meters', 'metre', 'metres'],
    ['length', 1e3, 'km', 'km', 'kms', 'kilometer', 'kilometers', 'kilometre', 'kilometres'],
    ['length', 0.0254, 'in', 'in', 'inch', 'inches', '"', '″'],
    ['length', 0.3048, 'ft', 'ft', 'foot', 'feet', "'", '′'],
    ['length', 0.9144, 'yd', 'yd', 'yds', 'yard', 'yards'],
    ['length', 1609.344, 'mi', 'mi', 'mile', 'miles'],
    ['length', 1852, 'nmi', 'nmi', 'nautical mile', 'nautical miles'],
    // mass (kg)
    ['mass', 1e-6, 'mg', 'mg', 'milligram', 'milligrams'],
    ['mass', 1e-3, 'g', 'g', 'gram', 'grams', 'gramme', 'grammes'],
    ['mass', 1, 'kg', 'kg', 'kgs', 'kilo', 'kilos', 'kilogram', 'kilograms'],
    ['mass', 1e3, 't', 't', 'tonne', 'tonnes', 'metric ton', 'metric tons'],
    ['mass', 0.028349523125, 'oz', 'oz', 'ounce', 'ounces'],
    ['mass', 0.45359237, 'lb', 'lb', 'lbs', 'pound', 'pounds'],
    ['mass', 6.35029318, 'st', 'st', 'stone', 'stones'],
    ['mass', 907.18474, 'ton', 'ton', 'tons', 'short ton', 'short tons'],
    ['mass', 2e-4, 'ct', 'ct', 'carat', 'carats'],
    // volume (L)
    ['volume', 1e-3, 'mL', 'ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres', 'cc', 'cm3', 'cm³'],
    ['volume', 1e-2, 'cL', 'cl', 'centiliter', 'centiliters', 'centilitre', 'centilitres'],
    ['volume', 1e-1, 'dL', 'dl', 'deciliter', 'deciliters', 'decilitre', 'decilitres'],
    ['volume', 1, 'L', 'l', 'ltr', 'liter', 'liters', 'litre', 'litres'],
    ['volume', 1e3, 'm³', 'm3', 'm³', 'cubic meter', 'cubic meters', 'cubic metre', 'cubic metres'],
    ['volume', 0.00492892159375, 'tsp', 'tsp', 'teaspoon', 'teaspoons'],
    ['volume', 0.01478676478125, 'tbsp', 'tbsp', 'tablespoon', 'tablespoons'],
    ['volume', 0.0295735295625, 'fl oz', 'fl oz', 'floz', 'fl. oz', 'fluid ounce', 'fluid ounces', 'oz', 'ounce', 'ounces'],
    ['volume', 0.2365882365, 'cup|cups', 'cup', 'cups'],
    ['volume', 0.473176473, 'pt', 'pt', 'pint', 'pints'],
    ['volume', 0.946352946, 'qt', 'qt', 'quart', 'quarts'],
    ['volume', 3.785411784, 'gal', 'gal', 'gallon', 'gallons'],
    // temperature (K)
    ['temp', [(v) => v + 273.15, (k) => k - 273.15], '°C', 'c', '°c', '° c', 'celsius', 'centigrade', 'degc', 'deg c', 'degrees c', 'degrees celsius', 'degree celsius'],
    ['temp', [(v) => (v - 32) * 5 / 9 + 273.15, (k) => (k - 273.15) * 9 / 5 + 32], '°F', 'f', '°f', '° f', 'fahrenheit', 'degf', 'deg f', 'degrees f', 'degrees fahrenheit', 'degree fahrenheit'],
    ['temp', [(v) => v, (k) => k], 'K', 'k', 'kelvin', 'kelvins'],
    // speed (m/s)
    ['speed', 1, 'm/s', 'm/s', 'mps', 'meters per second', 'metres per second'],
    ['speed', 1 / 3.6, 'km/h', 'km/h', 'kph', 'kmh', 'kmph', 'km per hour', 'kilometers per hour', 'kilometres per hour'],
    ['speed', 0.44704, 'mph', 'mph', 'mi/h', 'miles per hour'],
    ['speed', 1852 / 3600, 'kn', 'kn', 'kt', 'kts', 'knot', 'knots'],
    ['speed', 0.3048, 'ft/s', 'ft/s', 'fps', 'feet per second'],
    // area (m²)
    ['area', 1e-6, 'mm²', 'mm2', 'mm²', 'sq mm', 'square millimeter', 'square millimeters'],
    ['area', 1e-4, 'cm²', 'cm2', 'cm²', 'sq cm', 'square centimeter', 'square centimeters'],
    ['area', 1, 'm²', 'm2', 'm²', 'sqm', 'sq m', 'square meter', 'square meters', 'square metre', 'square metres'],
    ['area', 1e6, 'km²', 'km2', 'km²', 'sq km', 'square kilometer', 'square kilometers', 'square kilometre', 'square kilometres'],
    ['area', 1e4, 'ha', 'ha', 'hectare', 'hectares'],
    ['area', 4046.8564224, 'acre|acres', 'ac', 'acre', 'acres'],
    ['area', 0.09290304, 'sq ft', 'sq ft', 'sqft', 'ft2', 'ft²', 'square foot', 'square feet'],
    ['area', 0.00064516, 'sq in', 'sq in', 'in2', 'in²', 'square inch', 'square inches'],
    ['area', 0.83612736, 'sq yd', 'sq yd', 'yd2', 'yd²', 'square yard', 'square yards'],
    ['area', 2589988.110336, 'sq mi', 'sq mi', 'mi2', 'mi²', 'square mile', 'square miles'],
    // data (bytes; KB/MB/GB are decimal, like Finder; KiB/MiB/GiB are binary)
    ['data', 1 / 8, 'bit|bits', 'bit', 'bits'],
    ['data', 1, 'B', 'b', 'byte', 'bytes'],
    ['data', 1e3, 'KB', 'kb', 'kilobyte', 'kilobytes'],
    ['data', 1e6, 'MB', 'mb', 'megabyte', 'megabytes'],
    ['data', 1e9, 'GB', 'gb', 'gigabyte', 'gigabytes'],
    ['data', 1e12, 'TB', 'tb', 'terabyte', 'terabytes'],
    ['data', 1e15, 'PB', 'pb', 'petabyte', 'petabytes'],
    ['data', 1024, 'KiB', 'kib', 'kibibyte', 'kibibytes'],
    ['data', 1024 ** 2, 'MiB', 'mib', 'mebibyte', 'mebibytes'],
    ['data', 1024 ** 3, 'GiB', 'gib', 'gibibyte', 'gibibytes'],
    ['data', 1024 ** 4, 'TiB', 'tib', 'tebibyte', 'tebibytes'],
    ['data', 1e3 / 8, 'kbit', 'kbit', 'kilobit', 'kilobits'],
    ['data', 1e6 / 8, 'Mbit', 'mbit', 'megabit', 'megabits'],
    ['data', 1e9 / 8, 'Gbit', 'gbit', 'gigabit', 'gigabits'],
    // time (s)
    ['time', 1e-3, 'ms', 'ms', 'millisecond', 'milliseconds'],
    ['time', 1, 's', 's', 'sec', 'secs', 'second', 'seconds'],
    ['time', 60, 'min', 'min', 'mins', 'minute', 'minutes', 'm'],
    ['time', 3600, 'h', 'h', 'hr', 'hrs', 'hour', 'hours'],
    ['time', 86400, 'day|days', 'd', 'day', 'days'],
    ['time', 604800, 'week|weeks', 'wk', 'wks', 'week', 'weeks'],
    ['time', 2629746, 'month|months', 'mo', 'month', 'months'],
    ['time', 31556952, 'year|years', 'yr', 'yrs', 'year', 'years'],
  ].map(([dim, f, sym, ...aliases]) => ({ dim, f, sym, aliases }));

  /* ---------- currencies ---------- */
  // codes known without rates (to say "no rates yet" instead of nothing); with rates, every code in them counts
  const CODES = 'USD EUR JPY GBP CNY AUD CAD CHF HKD SGD NZD KRW INR PHP IDR MYR THB VND TWD MXN BRL ARS CLP COP PEN ZAR AED SAR QAR KWD ILS TRY RUB PLN CZK HUF SEK NOK DKK ISK RON BGN UAH EGP NGN KES PKR BDT LKR NPR'.split(' ');
  // a name or symbol → candidate codes; the first one wins unless your own currency is among them
  const CUR_NAMES = {
    'dollar': ['USD', 'CAD', 'AUD', 'NZD', 'SGD', 'HKD', 'TWD'], 'dollars': 'dollar', 'bucks': 'dollar', 'buck': 'dollar', '$': 'dollar',
    'us$': ['USD'], 'c$': ['CAD'], 'ca$': ['CAD'], 'a$': ['AUD'], 'au$': ['AUD'], 'nz$': ['NZD'], 's$': ['SGD'], 'hk$': ['HKD'], 'nt$': ['TWD'], 'r$': ['BRL'],
    'euro': ['EUR'], 'euros': 'euro', '€': 'euro',
    'pound': ['GBP'], 'pounds': 'pound', 'quid': 'pound', '£': 'pound', 'sterling': 'pound',
    'yen': ['JPY'], '¥': ['JPY', 'CNY'], 'yuan': ['CNY'], 'rmb': ['CNY'], 'renminbi': ['CNY'],
    'peso': ['MXN', 'PHP', 'ARS', 'CLP', 'COP'], 'pesos': 'peso', '₱': ['PHP'],
    'rupee': ['INR', 'PKR', 'LKR', 'NPR'], 'rupees': 'rupee', '₹': ['INR'],
    'won': ['KRW'], '₩': ['KRW'], 'baht': ['THB'], '฿': ['THB'], 'ringgit': ['MYR'], 'rupiah': ['IDR'], 'dong': ['VND'], '₫': ['VND'],
    'franc': ['CHF'], 'francs': 'franc', 'real': ['BRL'], 'reais': 'real', 'rand': ['ZAR'], 'dirham': ['AED'], 'dirhams': 'dirham',
    'riyal': ['SAR', 'QAR'], 'riyals': 'riyal', 'krona': ['SEK', 'ISK'], 'kronor': ['SEK'], 'krone': ['NOK', 'DKK'], 'kroner': 'krone',
    'lira': ['TRY'], '₺': ['TRY'], 'ruble': ['RUB'], 'rubles': 'ruble', 'rouble': 'ruble', 'roubles': 'ruble', '₽': ['RUB'],
    'zloty': ['PLN'], 'shekel': ['ILS'], 'shekels': 'shekel', '₪': ['ILS'], 'naira': ['NGN'], '₦': ['NGN'], 'hryvnia': ['UAH'], '₴': ['UAH'],
  };
  const curNames = (k) => { let v = CUR_NAMES[k]; while (typeof v === 'string') v = CUR_NAMES[v]; return v || null; };
  // symbols that come before the amount: '$50', '€50', 'US$ 20' (longest first: 'hk$' before '$')
  const PREFIX_SYMS = Object.keys(CUR_NAMES).filter((k) => !/^[a-z]+$/.test(k)).sort((a, b) => b.length - a.length);
  // a region → its currency (the default target of '1000 jpy'); the euro area is listed once
  const REGION_CUR = {
    US: 'USD', PH: 'PHP', JP: 'JPY', GB: 'GBP', UK: 'GBP', CN: 'CNY', AU: 'AUD', CA: 'CAD', CH: 'CHF', HK: 'HKD', SG: 'SGD', NZ: 'NZD',
    KR: 'KRW', IN: 'INR', ID: 'IDR', MY: 'MYR', TH: 'THB', VN: 'VND', TW: 'TWD', MX: 'MXN', BR: 'BRL', AR: 'ARS', CL: 'CLP', CO: 'COP',
    PE: 'PEN', ZA: 'ZAR', AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', IL: 'ILS', TR: 'TRY', RU: 'RUB', PL: 'PLN', CZ: 'CZK', HU: 'HUF',
    SE: 'SEK', NO: 'NOK', DK: 'DKK', IS: 'ISK', RO: 'RON', BG: 'BGN', UA: 'UAH', EG: 'EGP', NG: 'NGN', KE: 'KES', PK: 'PKR', BD: 'BDT',
    LK: 'LKR', NP: 'NPR',
    ...Object.fromEntries('AT BE CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ').map((r) => [r, 'EUR'])),
  };
  /* your own currency: opts.home, else from the region (main passes the system's), else the locale ('en-PH'), else USD */
  function homeCurrency({ home, region, locale } = {}) {
    if (home && /^[A-Z]{3}$/.test(home)) return home;
    if (region && REGION_CUR[String(region).toUpperCase()]) return REGION_CUR[String(region).toUpperCase()];
    const m = /[-_]([A-Za-z]{2})\b/.exec(String(locale || ''));
    return (m && REGION_CUR[m[1].toUpperCase()]) || 'USD';
  }
  const pickCode = (codes, home) => (codes.includes(home) ? home : codes[0]);

  /* every alias (lower case) → [{ dim, f, sym } | { dim: 'cur', codes }], longest alias first for matching */
  const ALIAS = new Map();
  for (const u of UNITS) for (const a of u.aliases) { if (!ALIAS.has(a)) ALIAS.set(a, []); ALIAS.get(a).push(u); }
  for (const k of Object.keys(CUR_NAMES)) { if (!ALIAS.has(k)) ALIAS.set(k, []); ALIAS.get(k).push({ dim: 'cur', codes: curNames(k) }); }
  const ALIASES = [...ALIAS.keys()].sort((a, b) => b.length - a.length);
  const isLetter = (c) => /[a-zµ]/.test(c || '');
  /* a unit at the start of s → { cands, len } (a word alias must end at a word boundary: 'm' isn't the 'm' of 'miles') */
  function matchUnit(s, codes) {
    let best = null;
    for (const a of ALIASES) {
      if (!s.startsWith(a)) continue;
      if (isLetter(a[a.length - 1]) && isLetter(s[a.length])) continue;
      best = { cands: [...ALIAS.get(a)], len: a.length };
      break;
    }
    const code = /^[a-z]{3}(?![a-z])/.exec(s);
    if (code && codes.has(code[0].toUpperCase()) && (!best || best.len <= 3)) {
      const c = { dim: 'cur', codes: [code[0].toUpperCase()] };
      if (!best) best = { cands: [c], len: 3 }; else if (best.len === 3) best.cands.push(c);   // 'cup' the cup, else the Cuban peso
    }
    return best;
  }
  /* '6 ft 2 in', '5 km', '$50', '€ 20', '1h 30min', '(2+3) kg' → { terms: [{ n, cands }], prefixed } */
  function parseQuantity(s, codes) {
    s = s.trim();
    let pre = null;
    for (const sym of PREFIX_SYMS) if (s.startsWith(sym)) { pre = sym; s = s.slice(sym.length).trim(); break; }
    const terms = [];
    while (s) {
      const m = parseMath(s, { whole: false });
      if (!m || m.pct) return null;
      s = s.slice(m.end).trim();
      if (pre) {
        if (s) return null;
        terms.push({ n: m.value, cands: [{ dim: 'cur', codes: curNames(pre) }] });
        break;
      }
      const u = matchUnit(s, codes);
      if (!u) return null;
      terms.push({ n: m.value, cands: u.cands });
      s = s.slice(u.len).trim();
      if (s.startsWith('and ')) s = s.slice(4);
    }
    return terms.length ? { terms, prefixed: !!pre } : null;
  }
  // 'cup|cups': the name for 1 and for any other amount
  const symFor = (u, n) => { const [one, many = one] = u.sym.split('|'); return Math.abs(n) === 1 ? one : many; };
  const toBase = (u, n) => (Array.isArray(u.f) ? u.f[0](n) : n * u.f);
  const fromBase = (u, b) => (Array.isArray(u.f) ? u.f[1](b) : b / u.f);

  /* each term + the target: the first reading where all of them measure the same thing */
  function resolve(terms, targets) {
    for (const t of targets) {
      const us = terms.map((x) => x.cands.find((c) => c.dim === t.dim));
      if (us.every(Boolean)) return { target: t, units: us };
    }
    return null;
  }

  const FEET_IN = /^(?:ft|feet|foot)\s*(?:and\s+|\+\s*)?(?:in|inch|inches)$/;
  function unitAnswer(q, src, targetStr, res) {
    const { target, units } = res;
    if (target.dim === 'temp' && q.terms.length > 1) return null;
    const base = q.terms.reduce((sum, x, i) => sum + toBase(units[i], x.n), 0);
    const srcText = q.terms.map((x, i) => `${fmt(x.n)} ${symFor(units[i], x.n)}`).join(' ');
    if (target.feetIn) {   // '190 cm in ft in' → 6 ft 2.8 in
      const inches = base / 0.0254;
      let ft = Math.floor(inches / 12), inch = Math.round((inches - ft * 12) * 10) / 10;
      if (inch >= 12) { ft++; inch = 0; }
      const text = `${ft} ft ${fmt(inch)} in`;
      return { kind: 'unit', text, detail: `${srcText} = ${text}`, copy: text, value: inches / 12 };
    }
    const v = fromBase(target, base);
    if (!Number.isFinite(v)) return null;
    const n = both(v, { sig: 6, dec: 6 });
    const text = `${n.shown} ${symFor(target, Number(n.plain))}`;
    let detail = `${srcText} = ${text}`;
    if (target.sym === 'ft' && v > 0) { const ft = Math.floor(v), inch = Math.round((v - ft) * 120) / 10; if (inch > 0 && inch < 12) detail += ` · ${ft} ft ${fmt(inch)} in`; }
    return { kind: 'unit', text, detail, copy: n.plain, value: v };
  }

  /* ---------- currency ---------- */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const money = (v) => both(v, Math.abs(v) >= 1 ? { sig: 15, dec: 2 } : { sig: 4, dec: 2 });
  function moneyFixed(v) {   // 2 decimals always for amounts ≥ 1 ('5,770.10'), significant digits below
    const n = money(v);
    if (Math.abs(v) < 1) return n;
    const fix = (s) => (s.includes('.') ? s.replace(/\.(\d)$/, (_, d) => `.${d}0`) : s + '.00');
    return { shown: fix(n.shown), plain: fix(n.plain) };
  }
  function currencyAnswer(amount, from, to, o) {
    const R = o.rates;
    if (!R || !R.rates) {
      return { kind: 'currency', text: o.ratesPending ? 'Getting exchange rates…' : 'No exchange rates yet',
        detail: o.ratesPending ? `${fmt(amount)} ${from} → ${to}` : 'Connect to the internet once: the rates are kept for offline use', copy: null };
    }
    const a = R.rates[from], b = R.rates[to];
    if (!(a > 0) || !(b > 0)) return { kind: 'currency', text: `No rate for ${!(a > 0) ? from : to}`, detail: `The exchange-rate service doesn't list ${!(a > 0) ? from : to}`, copy: null };
    const v = amount / a * b, n = moneyFixed(v);
    const text = `${n.shown} ${to}`;
    const one = both(b / a, { sig: 6, dec: 4 });
    const when = R.date || R.at;
    const age = (o.now ?? Date.now()) - (R.at || when || 0);
    const d = when ? ymdIn(when, o.localZone) : null;
    const dateLabel = d ? `${MONTHS[d.mo - 1].slice(0, 3)} ${d.d}` : '';
    const stale = age > 3 * 86400e3;
    return { kind: 'currency', text, copy: n.plain, value: v,
      detail: `${money(amount).shown} ${from} · 1 ${from} = ${one.shown} ${to}${dateLabel ? ` · ${stale ? 'rates from ' + dateLabel + ' (offline)' : dateLabel}` : ''}` };
  }

  /* ---------- conversions: '<quantity> in|to|as <unit>' and '1000 jpy' ---------- */
  // the separator before the target; lookaheads so '2 in to cm' finds both ' in' and ' to'
  const SEP = /\s+(?:in|to|as|into)(?=\s)|\s*(?:->|→|=>|=)(?=\s*\S)/g;
  function convert(s, o) {
    // the codes in the rates, and the common ones even when the rates lack them ('No rate for SEK' beats nothing)
    const codes = new Set([...CODES, ...(o.rates && o.rates.rates ? Object.keys(o.rates.rates).filter((c) => /^[A-Z]{3}$/.test(c)) : [])]);
    const seps = [...s.matchAll(SEP)].reverse();
    for (const m of seps) {
      const left = s.slice(0, m.index), right = s.slice(m.index + m[0].length).trim();
      if (!left.trim() || !right) continue;
      const q = parseQuantity(left, codes);
      if (!q) continue;
      let targets;
      if (FEET_IN.test(right)) targets = [{ dim: 'length', f: 0.3048, sym: 'ft', feetIn: true }];
      else {
        const u = matchUnit(right, codes);
        if (!u || u.len !== right.length) continue;
        targets = u.cands;
      }
      const res = resolve(q.terms, targets);
      if (!res) continue;
      if (res.target.dim === 'cur') {
        if (o.currency === false || q.terms.length !== 1) return null;
        const home = homeCurrency(o);
        return currencyAnswer(q.terms[0].n, pickCode(res.units[0].codes, home), pickCode(res.target.codes, home), o);
      }
      return unitAnswer(q, left, right, res);
    }
    // no target: an amount of money alone ('1000 jpy', '€50', '20 dollars') → your own currency
    if (o.currency === false) return null;
    const q = parseQuantity(s, codes);
    if (!q || q.terms.length !== 1 || q.terms[0].cands[0].dim !== 'cur') return null;
    const home = homeCurrency(o);
    const from = pickCode(q.terms[0].cands[0].codes, home);
    const to = from === home ? (home === 'USD' ? 'EUR' : 'USD') : home;
    return currencyAnswer(q.terms[0].n, from, to, o);
  }

  /* ---------- time zones (Intl only, no network) ---------- */
  const ABBR = {
    // abbreviations people type (the zone they mean, summer or winter)
    pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', pt: 'America/Los_Angeles', pacific: 'America/Los_Angeles',
    mst: 'America/Denver', mdt: 'America/Denver', mt: 'America/Denver', mountain: 'America/Denver',
    cst: 'America/Chicago', cdt: 'America/Chicago', ct: 'America/Chicago', central: 'America/Chicago',
    est: 'America/New_York', edt: 'America/New_York', et: 'America/New_York', eastern: 'America/New_York',
    akst: 'America/Anchorage', akdt: 'America/Anchorage', hst: 'Pacific/Honolulu', ast: 'America/Halifax', nst: 'America/St_Johns',
    gmt: 'UTC', utc: 'UTC', z: 'UTC', zulu: 'UTC', bst: 'Europe/London', wet: 'Europe/Lisbon', cet: 'Europe/Paris', cest: 'Europe/Paris',
    eet: 'Europe/Athens', eest: 'Europe/Athens', msk: 'Europe/Moscow', ist: 'Asia/Kolkata', pkt: 'Asia/Karachi', npt: 'Asia/Kathmandu',
    ict: 'Asia/Bangkok', wib: 'Asia/Jakarta', sgt: 'Asia/Singapore', hkt: 'Asia/Hong_Kong', pht: 'Asia/Manila', phst: 'Asia/Manila',
    jst: 'Asia/Tokyo', kst: 'Asia/Seoul', awst: 'Australia/Perth', acst: 'Australia/Adelaide', aest: 'Australia/Sydney',
    aedt: 'Australia/Sydney', nzst: 'Pacific/Auckland', nzdt: 'Pacific/Auckland', gst: 'Asia/Dubai', sast: 'Africa/Johannesburg',
    eat: 'Africa/Nairobi', wat: 'Africa/Lagos', brt: 'America/Sao_Paulo', art: 'America/Argentina/Buenos_Aires',
  };
  const PLACES = {
    // cities and countries that aren't an IANA zone's own name (those come from Intl below)
    'san francisco': 'America/Los_Angeles', sf: 'America/Los_Angeles', la: 'America/Los_Angeles', seattle: 'America/Los_Angeles',
    portland: 'America/Los_Angeles', 'las vegas': 'America/Los_Angeles', vegas: 'America/Los_Angeles', 'san diego': 'America/Los_Angeles',
    'silicon valley': 'America/Los_Angeles', california: 'America/Los_Angeles', austin: 'America/Chicago', dallas: 'America/Chicago',
    houston: 'America/Chicago', texas: 'America/Chicago', 'salt lake city': 'America/Denver', nyc: 'America/New_York', ny: 'America/New_York',
    boston: 'America/New_York', washington: 'America/New_York', dc: 'America/New_York', 'washington dc': 'America/New_York',
    miami: 'America/New_York', atlanta: 'America/New_York', philadelphia: 'America/New_York', montreal: 'America/Toronto',
    ottawa: 'America/Toronto', 'mexico city': 'America/Mexico_City', 'rio de janeiro': 'America/Sao_Paulo',
    brazil: 'America/Sao_Paulo', 'buenos aires': 'America/Argentina/Buenos_Aires', uk: 'Europe/London', england: 'Europe/London',
    britain: 'Europe/London', scotland: 'Europe/London', edinburgh: 'Europe/London', manchester: 'Europe/London', ireland: 'Europe/Dublin',
    france: 'Europe/Paris', germany: 'Europe/Berlin', munich: 'Europe/Berlin', frankfurt: 'Europe/Berlin', spain: 'Europe/Madrid',
    barcelona: 'Europe/Madrid', italy: 'Europe/Rome', milan: 'Europe/Rome', netherlands: 'Europe/Amsterdam', switzerland: 'Europe/Zurich',
    geneva: 'Europe/Zurich', sweden: 'Europe/Stockholm', norway: 'Europe/Oslo', denmark: 'Europe/Copenhagen', poland: 'Europe/Warsaw',
    greece: 'Europe/Athens', turkey: 'Europe/Istanbul', russia: 'Europe/Moscow', 'st petersburg': 'Europe/Moscow', ukraine: 'Europe/Kyiv',
    kiev: 'Europe/Kyiv', kyiv: 'Europe/Kyiv', kathmandu: 'Asia/Kathmandu', israel: 'Asia/Jerusalem', 'tel aviv': 'Asia/Jerusalem', egypt: 'Africa/Cairo', uae: 'Asia/Dubai',
    'abu dhabi': 'Asia/Dubai', 'saudi arabia': 'Asia/Riyadh', india: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', delhi: 'Asia/Kolkata',
    'new delhi': 'Asia/Kolkata', kolkata: 'Asia/Kolkata', calcutta: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', bengaluru: 'Asia/Kolkata', chennai: 'Asia/Kolkata', hyderabad: 'Asia/Kolkata',
    pakistan: 'Asia/Karachi', lahore: 'Asia/Karachi', islamabad: 'Asia/Karachi', bangladesh: 'Asia/Dhaka', nepal: 'Asia/Kathmandu',
    thailand: 'Asia/Bangkok', vietnam: 'Asia/Ho_Chi_Minh', hanoi: 'Asia/Ho_Chi_Minh', saigon: 'Asia/Ho_Chi_Minh', 'ho chi minh city': 'Asia/Ho_Chi_Minh',
    indonesia: 'Asia/Jakarta', bali: 'Asia/Makassar', malaysia: 'Asia/Kuala_Lumpur', philippines: 'Asia/Manila', cebu: 'Asia/Manila',
    davao: 'Asia/Manila', 'quezon city': 'Asia/Manila', makati: 'Asia/Manila', china: 'Asia/Shanghai', beijing: 'Asia/Shanghai',
    shenzhen: 'Asia/Shanghai', guangzhou: 'Asia/Shanghai', taiwan: 'Asia/Taipei', japan: 'Asia/Tokyo', osaka: 'Asia/Tokyo', kyoto: 'Asia/Tokyo',
    korea: 'Asia/Seoul', 'south korea': 'Asia/Seoul', busan: 'Asia/Seoul', canberra: 'Australia/Sydney', 'new zealand': 'Pacific/Auckland',
    nz: 'Pacific/Auckland', wellington: 'Pacific/Auckland', 'south africa': 'Africa/Johannesburg', 'cape town': 'Africa/Johannesburg',
    kenya: 'Africa/Nairobi', nigeria: 'Africa/Lagos', hawaii: 'Pacific/Honolulu', alaska: 'America/Anchorage',
  };
  // shown in capitals: abbreviations ('PST', 'AEDT') and short place names ('NYC', 'UK'); the rest title-cased
  const zoneLabel = (name) => ((ABBR[name] && name.length <= 4) || (PLACES[name] && name.length <= 3) ? name.toUpperCase() : titleCase(name));
  let ianaIndex = null;
  function ianaByName() {   // 'new york' → America/New_York, 'asia/manila' → Asia/Manila, from Intl's own list
    if (ianaIndex) return ianaIndex;
    ianaIndex = new Map();
    let list = [];
    try { list = Intl.supportedValuesOf('timeZone'); } catch {}
    for (const z of list) {
      ianaIndex.set(z.toLowerCase(), z);
      const city = z.split('/').pop().toLowerCase().replace(/_/g, ' ');
      if (!ianaIndex.has(city)) ianaIndex.set(city, z);
    }
    return ianaIndex;
  }
  const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
  const LOCAL_WORDS = new Set(['local', 'here', 'me', 'my time', 'local time', 'my place']);
  /* a place / abbreviation / 'utc+8' → { tz } or { fixed: minutes }, with the label to show */
  function zoneOf(raw, o) {
    const name = String(raw || '').trim().replace(/[.?!,]+$/g, '').replace(/\s+time$/, '').trim();
    if (!name) return null;
    if (LOCAL_WORDS.has(name)) return { tz: localZone(o), label: 'your time', local: true };
    const off = /^(?:utc|gmt)?\s*([+-])\s*(\d{1,2})(?::?(\d{2}))?$/.exec(name);
    if (off && (/^(utc|gmt)/.test(name) || name.includes(':'))) {
      const mins = (off[1] === '-' ? -1 : 1) * (Number(off[2]) * 60 + Number(off[3] || 0));
      if (Math.abs(mins) > 14 * 60) return null;
      return { fixed: mins, label: `GMT${gmtLabel(mins)}` };
    }
    const known = ABBR[name] || PLACES[name];
    if (known) return validZone(known) && { tz: known, label: zoneLabel(name) };
    // an IANA zone by its city ('manila') or its full name ('asia/kolkata': Intl takes any case and old names)
    const z = ianaByName().get(name) || (name.includes('/') && validZone(name));
    if (z) return { tz: z, label: titleCase(name.split('/').pop().replace(/_/g, ' ')) };
    return null;
  }
  /* a zone this engine knows → its canonical name, else null */
  function validZone(tz) {
    try { return new Intl.DateTimeFormat('en-US', { timeZone: tz }).resolvedOptions().timeZone || tz; } catch { return null; }
  }
  let sysZone = null;
  const localZone = (o) => (o && o.localZone) || sysZone || (sysZone = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } })());
  const dtfCache = new Map();
  /* minutes ahead of UTC at instant ms in zone z ({ tz } or { fixed }) */
  function offsetAt(ms, z) {
    if (z.fixed != null) return z.fixed;
    let f = dtfCache.get(z.tz);
    if (!f) {
      f = new Intl.DateTimeFormat('en-US', { timeZone: z.tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
      dtfCache.set(z.tz, f);
    }
    const p = {};
    for (const x of f.formatToParts(new Date(ms))) p[x.type] = Number(x.value);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
    return Math.round((asUtc - Math.floor(ms / 1000) * 1000) / 60000);
  }
  /* the wall clock in zone z at instant ms */
  function wall(ms, z) {
    const d = new Date(ms + offsetAt(ms, z) * 60000);
    return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() };
  }
  /* a wall-clock time in zone z → the instant (handles DST: re-checks the offset at the guessed instant) */
  function instantOf(y, mo, d, h, mi, z) {
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    const o1 = offsetAt(guess, z);
    let t = guess - o1 * 60000;
    const o2 = offsetAt(t, z);
    if (o2 !== o1) t = guess - o2 * 60000;
    return t;
  }
  function ymdIn(ms, tz) { const w = wall(ms, { tz: tz || localZone() }); return w; }
  function gmtLabel(mins) {
    if (!mins) return '';
    const a = Math.abs(mins);
    return `${mins < 0 ? '-' : '+'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`;
  }
  function uses12h(o) {
    if (typeof o.hour12 === 'boolean') return o.hour12;
    try { return !!new Intl.DateTimeFormat(o.locale || undefined, { hour: 'numeric' }).resolvedOptions().hour12; } catch { return true; }
  }
  const clock = (w, h12) => (h12 ? `${w.h % 12 || 12}:${String(w.mi).padStart(2, '0')} ${w.h < 12 ? 'AM' : 'PM'}` : `${String(w.h).padStart(2, '0')}:${String(w.mi).padStart(2, '0')}`);
  const dayShort = (w) => `${DAYS[w.wd].slice(0, 3)}, ${MONTHS[w.mo - 1].slice(0, 3)} ${w.d}`;
  function hoursApart(mins) {
    if (!mins) return 'same time as';
    const a = Math.abs(mins), h = Math.floor(a / 60), m = a % 60;
    return `${h ? h + ' h' : ''}${h && m ? ' ' : ''}${m ? m + ' min' : ''} ${mins > 0 ? 'ahead of' : 'behind'}`;
  }

  const TIME_RE = /^(now|noon|midnight|(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|a|p)?)(?=\s|$)\s*(.*)$/;
  function timeQuery(s, o) {
    const now = o.now ?? Date.now(), h12 = uses12h(o);
    // 'now in tokyo', 'time in tokyo', 'what time is it in tokyo', 'tokyo time'
    let m = /^(?:what(?:'s| is)?\s+)?(?:the\s+)?(?:current\s+)?(?:time|now|time now)(?:\s+is\s+it)?\s+(?:in|at)\s+(.+)$/.exec(s)
      || /^(.+?)\s+time(?:\s+now)?$/.exec(s);
    if (m) {
      const z = zoneOf(m[1], o);
      if (!z || z.local) return null;
      const w = wall(now, z), here = { tz: localZone(o) };
      const diff = offsetAt(now, z) - offsetAt(now, here);
      const text = clock(w, h12);
      return { kind: 'time', text, copy: text, detail: `${dayShort(w)} · ${z.label} (GMT${gmtLabel(offsetAt(now, z))}) · ${hoursApart(diff)} you` };
    }
    // '3pm pst in manila', '9:30 london to new york', '3pm in manila' (from your time), '3pm pst' (to your time)
    m = TIME_RE.exec(s);
    if (!m) return null;
    const [, word, hh, mm, ap, rest] = m;
    if (!word.match(/^(now|noon|midnight)$/) && !mm && !ap) return null;   // a bare '9' isn't a time
    let srcName = rest, dstName = null;
    const sep = /^(?:(.*?)\s+)?(?:in|to|as|into|->|→)\s+(.+)$/.exec(rest);
    if (sep) { srcName = sep[1] || ''; dstName = sep[2]; }
    const src = srcName.trim() ? zoneOf(srcName, o) : { tz: localZone(o), label: 'your time', local: true };
    const dst = dstName ? zoneOf(dstName, o) : { tz: localZone(o), label: 'your time', local: true };
    if (!src || !dst || (src.local && dst.local)) return null;
    let t;
    if (word === 'now') t = now;
    else {
      let h = word === 'noon' ? 12 : word === 'midnight' ? 0 : Number(hh);
      const mi = mm ? Number(mm) : 0;
      if (ap) { if (h < 1 || h > 12) return null; const pm = ap[0] === 'p'; h = (h % 12) + (pm ? 12 : 0); }
      if (h > 23 || mi > 59) return null;
      const today = wall(now, src);
      t = instantOf(today.y, today.mo, today.d, h, mi, src);
    }
    const a = wall(t, src), b = wall(t, dst);
    const text = clock(b, h12);
    const dayDiff = Math.round((Date.UTC(b.y, b.mo - 1, b.d) - Date.UTC(a.y, a.mo - 1, a.d)) / 864e5);
    const rel = dayDiff === 1 ? ' (next day)' : dayDiff === -1 ? ' (day before)' : '';
    return { kind: 'time', text, copy: text,
      detail: `${dayShort(b)}${rel} · ${dst.label} · ${clock(a, h12)} ${DAYS[a.wd].slice(0, 3)} ${src.label}` };
  }

  /* ---------- dates ---------- */
  const MONTH_IX = new Map();
  MONTHS.forEach((m, i) => { const l = m.toLowerCase(); MONTH_IX.set(l, i + 1); MONTH_IX.set(l.slice(0, 3), i + 1); if (l.length > 4) MONTH_IX.set(l.slice(0, 4), i + 1); });
  const HOLIDAYS = { christmas: [12, 25], xmas: [12, 25], 'christmas day': [12, 25], 'christmas eve': [12, 24], 'new year': [1, 1], 'new years': [1, 1], "new year's": [1, 1], 'new years day': [1, 1], "new year's day": [1, 1], 'new years eve': [12, 31], "new year's eve": [12, 31], halloween: [10, 31], valentines: [2, 14], "valentine's": [2, 14], "valentine's day": [2, 14], 'valentines day': [2, 14] };
  const dayNum = (y, mo, d) => Date.UTC(y, mo - 1, d) / 864e5;
  const fromDayNum = (n) => { const x = new Date(n * 864e5); return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate(), wd: x.getUTCDay() }; };
  const validYmd = (y, mo, d) => mo >= 1 && mo <= 12 && d >= 1 && d <= 31 && fromDayNum(dayNum(y, mo, d)).d === d;
  /* 'today', 'tomorrow', 'dec 25', '25 december 2027', '2026-12-25', 'christmas' → { y, mo, d, yearless } */
  function parseDate(s, today) {
    s = s.trim().replace(/[.,]+$/, '');
    if (s === 'today' || s === 'now') return { ...today };
    if (s === 'tomorrow') return fromDayNum(dayNum(today.y, today.mo, today.d) + 1);
    if (s === 'yesterday') return fromDayNum(dayNum(today.y, today.mo, today.d) - 1);
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (m) return validYmd(+m[1], +m[2], +m[3]) ? { y: +m[1], mo: +m[2], d: +m[3] } : null;
    let mo, d, y;
    if ((m = /^([a-z]+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/.exec(s))) [mo, d, y] = [MONTH_IX.get(m[1]), +m[2], m[3]];
    else if ((m = /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)\.?(?:,?\s+(\d{4}))?$/.exec(s))) [mo, d, y] = [MONTH_IX.get(m[2]), +m[1], m[3]];
    else if ((m = /^([a-z' ]+?)(?:\s+(\d{4}))?$/.exec(s)) && HOLIDAYS[m[1]]) [mo, d, y] = [...HOLIDAYS[m[1]], m[2]];
    if (!mo) return null;
    const yy = y ? Number(y) : today.y;
    if (!validYmd(yy, mo, d)) return null;
    return { y: yy, mo, d, yearless: !y };
  }
  // the next one on or after today, for a date given without a year
  const upcoming = (x, today) => (x.yearless && dayNum(x.y, x.mo, x.d) < dayNum(today.y, today.mo, today.d) ? { ...x, y: x.y + 1 } : x);
  const UNIT_DAYS = { day: 1, days: 1, d: 1, week: 7, weeks: 7, wk: 7, wks: 7, w: 7 };
  const UNIT_MONTHS = { month: 1, months: 1, mo: 1, mos: 1, year: 12, years: 12, yr: 12, yrs: 12, y: 12 };
  function addTo(x, n, unit) {
    if (UNIT_DAYS[unit]) return fromDayNum(dayNum(x.y, x.mo, x.d) + n * UNIT_DAYS[unit]);
    // months and years keep the day of the month, or the month's last day (Jan 31 + 1 month = Feb 28)
    const total = x.y * 12 + (x.mo - 1) + n * UNIT_MONTHS[unit];
    const y = Math.floor(total / 12), mo = total - y * 12 + 1;
    const lastDay = fromDayNum(dayNum(y, mo + 1, 1) - 1).d;   // Date.UTC rolls month 13 into January
    return fromDayNum(dayNum(y, mo, Math.min(x.d, lastDay)));
  }
  const longDate = (x) => { const w = fromDayNum(dayNum(x.y, x.mo, x.d)); return `${DAYS[w.wd].slice(0, 3)}, ${MONTHS[w.mo - 1].slice(0, 3)} ${w.d}, ${w.y}`; };
  function relDays(n) {
    if (n === 0) return 'today';
    if (n === 1) return 'tomorrow';
    if (n === -1) return 'yesterday';
    return n > 0 ? `in ${fmt(n)} days` : `${fmt(-n)} days ago`;
  }
  const UNIT_RE = '(days?|d|weeks?|wks?|w|months?|mos?|years?|yrs?|y)';
  function dateQuery(s, o) {
    const now = o.now ?? Date.now();
    const t = wall(now, { tz: localZone(o) }), today = { y: t.y, mo: t.mo, d: t.d };
    const todayN = dayNum(today.y, today.mo, today.d);
    const answer = (x) => { const text = longDate(x); return { kind: 'date', text, copy: text, detail: relDays(dayNum(x.y, x.mo, x.d) - todayN) }; };
    let m;
    // 'today + 90 days', 'dec 25 - 2 weeks'
    if ((m = new RegExp(`^(.+?)\\s*([+-])\\s*(\\d+)\\s*${UNIT_RE}$`).exec(s))) {
      const x = parseDate(m[1], today);
      if (x) return answer(addTo(upcoming(x, today), (m[2] === '-' ? -1 : 1) * Number(m[3]), m[4]));
    }
    // '90 days from today', '2 weeks after dec 25', '3 days before christmas', '10 days ago', 'in 90 days'
    if ((m = new RegExp(`^(\\d+)\\s*${UNIT_RE}\\s+(from|after|before)\\s+(.+)$`).exec(s))) {
      const x = parseDate(m[4], today);
      if (x) return answer(addTo(upcoming(x, today), (m[3] === 'before' ? -1 : 1) * Number(m[1]), m[2]));
    }
    if ((m = new RegExp(`^(\\d+)\\s*${UNIT_RE}\\s+ago$`).exec(s))) return answer(addTo(today, -Number(m[1]), m[2]));
    if ((m = new RegExp(`^in\\s+(\\d+)\\s*${UNIT_RE}$`).exec(s))) return answer(addTo(today, Number(m[1]), m[2]));
    // 'days until dec 25', 'weeks till christmas', 'days since jan 1'
    if ((m = /^(?:how many\s+)?(days|weeks)\s+(until|till|til|to|before|since|from)\s+(.+?)\??$/.exec(s))) {
      let x = parseDate(m[3], today);
      if (!x) return null;
      const since = m[2] === 'since' || m[2] === 'from';
      if (x.yearless) {
        if (!since) x = upcoming(x, today);
        else if (dayNum(x.y, x.mo, x.d) > todayN) x = { ...x, y: x.y - 1 };
      }
      const n = since ? todayN - dayNum(x.y, x.mo, x.d) : dayNum(x.y, x.mo, x.d) - todayN;
      const label = `${since ? 'since' : 'until'} ${longDate(x)}`;
      if (m[1] === 'weeks') {
        const w = Math.trunc(n / 7), r = n % 7;
        const text = `${w} week${Math.abs(w) === 1 ? '' : 's'}${r ? ` ${r} day${Math.abs(r) === 1 ? '' : 's'}` : ''}`;
        return { kind: 'date', text, copy: fmt(n / 7, { sig: 6, dec: 2, grouped: false }), value: n / 7, detail: label };
      }
      return { kind: 'date', text: `${fmt(n)} day${Math.abs(n) === 1 ? '' : 's'}`, copy: String(n), value: n, detail: label };
    }
    // a date alone: 'dec 25', '2027-01-01', 'christmas' (not 'today': nothing to work out)
    if (/^(today|now|tomorrow|yesterday)$/.test(s)) return null;
    const x = parseDate(s, today);
    return x ? answer(upcoming(x, today)) : null;
  }

  /* ---------- math answer ---------- */
  function mathAnswer(s) {
    const r = parseMath(s);
    if (!r || !r.ops) return null;   // a number alone ('42') isn't a question
    const n = both(r.value);
    if (n.shown == null) return null;
    return { kind: 'math', text: n.shown, copy: n.plain, value: r.value, detail: s };
  }

  /* ---------- the front door ---------- */
  function normalize(text) {
    return String(text == null ? '' : text)
      .replace(/[   ]/g, ' ').replace(/[−–—]/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
      .replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3')
      .replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
      .toLowerCase().replace(/\s+/g, ' ').trim();
  }
  // squared / cubed symbols belong to area / volume units: keep them there ('m²' stays a unit; '3²' becomes 3^2)
  const unitSafe = (text) => String(text == null ? '' : text).replace(/([a-zA-Z])([²³])/g, (_, a, p) => a + (p === '²' ? '2' : '3'));
  function evaluate(text, opts = {}) {
    try {
      const s = normalize(unitSafe(text)).replace(/\s*[=?]+$/, '');   // '2+2=' is still 2+2
      if (!s || s.length > 200) return null;
      return dateQuery(s, opts) || timeQuery(s, opts) || convert(s, opts) || mathAnswer(s);
    } catch (e) {
      return null;
    }
  }

  return { evaluate, parseMath, fmt, homeCurrency, zoneOf, offsetAt, instantOf, normalize, UNITS, CODES };
});
