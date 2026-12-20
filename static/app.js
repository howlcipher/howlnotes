function howlFrameGrantHas(name) {
  var raw = "";
  if (typeof process !== "undefined" && process.env) {
    raw = process.env.HOWLFRAME_ALLOW_CAPS || "";
  } else if (typeof globalThis !== "undefined") {
    raw = globalThis.HOWLFRAME_ALLOW_CAPS;
  }
  if (typeof raw !== "string") return false;
  var parts = raw.split(",");
  for (var i = 0; i < parts.length; i++) {
    if (parts[i].trim() === name) return true;
  }
  return false;
}

var howlFrameSpecialPrefixes = [
  [[0,0,0,0,0,0,0,0,0,0,255,255,0,0,0,0], 104], // 0.0.0.0/8
  [[0,0,0,0,0,0,0,0,0,0,255,255,10,0,0,0], 104], // 10.0.0.0/8
  [[0,0,0,0,0,0,0,0,0,0,255,255,100,64,0,0], 106], // 100.64.0.0/10
  [[0,0,0,0,0,0,0,0,0,0,255,255,127,0,0,0], 104], // 127.0.0.0/8
  [[0,0,0,0,0,0,0,0,0,0,255,255,169,254,0,0], 112], // 169.254.0.0/16
  [[0,0,0,0,0,0,0,0,0,0,255,255,172,16,0,0], 108], // 172.16.0.0/12
  [[0,0,0,0,0,0,0,0,0,0,255,255,192,0,0,0], 120], // 192.0.0.0/24
  [[0,0,0,0,0,0,0,0,0,0,255,255,192,0,2,0], 120], // 192.0.2.0/24
  [[0,0,0,0,0,0,0,0,0,0,255,255,192,88,99,0], 120], // 192.88.99.0/24
  [[0,0,0,0,0,0,0,0,0,0,255,255,192,168,0,0], 112], // 192.168.0.0/16
  [[0,0,0,0,0,0,0,0,0,0,255,255,198,18,0,0], 111], // 198.18.0.0/15
  [[0,0,0,0,0,0,0,0,0,0,255,255,198,51,100,0], 120], // 198.51.100.0/24
  [[0,0,0,0,0,0,0,0,0,0,255,255,203,0,113,0], 120], // 203.0.113.0/24
  [[0,0,0,0,0,0,0,0,0,0,255,255,224,0,0,0], 100], // 224.0.0.0/4
  [[0,0,0,0,0,0,0,0,0,0,255,255,240,0,0,0], 100], // 240.0.0.0/4
  [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 128], // ::/128
  [[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1], 128], // ::1/128
  [[0,100,255,155,0,0,0,0,0,0,0,0,0,0,0,0], 96], // 64:ff9b::/96
  [[0,100,255,155,0,1,0,0,0,0,0,0,0,0,0,0], 48], // 64:ff9b:1::/48
  [[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 64], // 100::/64
  [[32,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 32], // 2001::/32
  [[32,1,13,184,0,0,0,0,0,0,0,0,0,0,0,0], 32], // 2001:db8::/32
  [[63,255,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 20], // 3fff::/20
  [[95,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 16], // 5f00::/16
  [[252,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 7], // fc00::/7
  [[254,128,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 10], // fe80::/10
  [[254,192,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 10], // fec0::/10
  [[255,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0], 8], // ff00::/8
];

var howlFrameRedirectSafeHeaders = ["accept", "accept-encoding", "accept-language", "content-type", "content-length", "content-encoding", "user-agent"];

function howlFrameGrantList() {
  var raw = "";
  if (typeof process !== "undefined" && process.env) {
    raw = process.env.HOWLFRAME_ALLOW_CAPS || "";
  } else if (typeof globalThis !== "undefined") {
    raw = globalThis.HOWLFRAME_ALLOW_CAPS;
  }
  if (typeof raw !== "string") return [];
  return raw.split(",").map(function (p) { return p.trim(); });
}

// Mirrors capability.Grants.AuthorizeFetch: exact host (WHATWG-canonical,
// so IP literals compare in canonical form) and port; an omitted grant port
// means the scheme default. The coarse network grant never fetches.
// howlFrameCanonHost mirrors capability's canonicalIP: an IPv4-mapped IPv6
// literal ([::ffff:a.b.c.d]) is the same host as a.b.c.d (#177).
function howlFrameCanonHost(hostname) {
  var h = String(hostname).toLowerCase();
  if (h.charAt(0) !== "[") return h;
  var b = howlFrameAddrBytes(h);
  if (b && b.slice(0, 12).join(",") === "0,0,0,0,0,0,0,0,0,0,255,255") return b.slice(12).join(".");
  return h;
}

function howlFrameFetchOrigin(u) {
  return u.protocol + "//" + howlFrameCanonHost(u.hostname) + ":" + (u.port || (u.protocol === "https:" ? "443" : "80"));
}

function howlFrameFetchAllowed(u) {
  if (!u || (u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) return false;
  if (u.hostname.charAt(u.hostname.length - 1) === ".") return false;
  var def = u.protocol === "https:" ? "443" : "80";
  var port = u.port || def;
  var grants = howlFrameGrantList();
  for (var i = 0; i < grants.length; i++) {
    if (grants[i].indexOf("network:fetch=") !== 0) continue;
    var spec = grants[i].slice("network:fetch=".length);
    if (spec === "" || /[\/@?#*%\s\\]/.test(spec) || spec.charAt(spec.length - 1) === ":") continue;
    var g;
    try { g = new URL("http://" + spec); } catch (e) { continue; }
    var writtenHost = spec.charAt(0) === "[" ? spec.slice(0, spec.indexOf("]") + 1) : spec.split(":")[0].toLowerCase();
    if (writtenHost.charAt(0) !== "[" && /(^|\.)[0-9][^.]*$/.test(writtenHost) && writtenHost !== g.hostname) continue;
    if (howlFrameCanonHost(g.hostname) !== howlFrameCanonHost(u.hostname)) continue;
    var gport = /:\d+$/.test(spec) ? spec.slice(spec.lastIndexOf(":") + 1) : def;
    if (String(Number(gport)) === gport && gport === port) return true;
  }
  return false;
}

function howlFrameFetchURL(raw, base) {
  var written = String(raw);
  if (written.indexOf("\\") >= 0 || /^https?:/i.test(written) && !/^https?:\/\/[^/]/i.test(written)) howlFrameFetchDeny();
  var u = new URL(written, base);
  // WHATWG rewrites short, octal and hexadecimal IPv4 before grant matching.
  var authority = /^(?:[a-z][a-z0-9+.-]*:)?\/\/([^/?#]*)/i.exec(written);
  if (authority) {
    var host = authority[1].slice(authority[1].lastIndexOf("@") + 1).split(":")[0].toLowerCase();
    if (host.charAt(0) !== "[" && /(^|\.)[0-9][^.]*$/.test(host) && host !== u.hostname) howlFrameFetchDeny();
  }
  return u;
}

function howlFrameFetchDeny() {
  throw new Error("CAPABILITY_DENIED: capability denied: network");
}

// Node checks private and metadata DNS results and pins the connection. A
// browser cannot inspect DNS, so its own network policy governs named hosts.
function howlFrameAddrBytes(a) {
  a = String(a).toLowerCase().replace(/^\[|\]$/g, "");
  var v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(a);
  if (v4) {
    var out4 = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255];
    for (var k = 1; k <= 4; k++) { var n4 = Number(v4[k]); if (n4 > 255) return null; out4.push(n4); }
    return out4;
  }
  if (a.indexOf(":") < 0 || a.indexOf("%") >= 0) return null;
  var tail = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(a);
  if (tail) {
    var t = howlFrameAddrBytes(tail[2]);
    if (!t) return null;
    a = tail[1] + ((t[12] << 8) | t[13]).toString(16) + ":" + ((t[14] << 8) | t[15]).toString(16);
  }
  var halves = a.split("::");
  if (halves.length > 2) return null;
  var head = halves[0] ? halves[0].split(":") : [];
  var rest = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  var fill = 8 - head.length - rest.length;
  if (halves.length === 1 ? fill !== 0 : fill < 1) return null;
  var groups = head.concat(new Array(halves.length === 2 ? fill : 0).fill("0"), rest);
  var out = [];
  for (var g = 0; g < groups.length; g++) {
    if (!/^[0-9a-f]{1,4}$/.test(groups[g])) return null;
    var n = parseInt(groups[g], 16);
    out.push(n >> 8, n & 255);
  }
  return out;
}

// howlFrameIsSpecial mirrors capability.ForbiddenDestination over the shared table.
function howlFrameIsSpecial(b) {
  var mapped = function (x) { return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255].concat(x); };
  if (b[0] === 0x20 && b[1] === 0x02 && howlFrameIsSpecial(mapped(b.slice(2, 6)))) return true;
  var compat = b.slice(0, 12).every(function (x) { return x === 0; });
  if (compat && !(b[12] === 0 && b[13] === 0 && b[14] === 0)) return howlFrameIsSpecial(mapped(b.slice(12, 16)));
  var translated = b.slice(0, 8).every(function (x) { return x === 0; }) && b[8] === 255 && b[9] === 255 && b[10] === 0 && b[11] === 0;
  if (translated) return howlFrameIsSpecial(mapped(b.slice(12, 16)));
  for (var i = 0; i < howlFrameSpecialPrefixes.length; i++) {
    var p = howlFrameSpecialPrefixes[i][0], bits = howlFrameSpecialPrefixes[i][1], ok = true;
    for (var k = 0; k < 16 && ok && bits > 0; k++, bits -= 8) {
      var mask = bits >= 8 ? 255 : (0xff << (8 - bits)) & 255;
      ok = (b[k] & mask) === (p[k] & mask);
    }
    if (ok) return true;
  }
  return false;
}

function howlFrameIsLoopback(b) {
  if (!b) return false;
  var v4 = b.slice(0, 12).join(",") === "0,0,0,0,0,0,0,0,0,0,255,255";
  return v4 && b[12] === 127 || b.slice(0, 15).every(function (x) { return x === 0; }) && b[15] === 1;
}

function howlFrameForbiddenAddress(address, explicit) {
  var b = howlFrameAddrBytes(address);
  if (!b) return true;
  var v4 = b.slice(0, 12).join(",") === "0,0,0,0,0,0,0,0,0,0,255,255";
  if (v4 && b[12] >= 224 && b[12] <= 239 || b[0] === 0xff) return true;
  if (explicit) return false;
  return howlFrameIsSpecial(b);
}

async function howlFrameFetchResolvedOk(u) {
  var host = u.hostname.replace(/^\[|\]$/g, "");
  var literal = /^\[.*\]$/.test(u.hostname) || /^\d+\.\d+\.\d+\.\d+$/.test(host);
  if (literal) return !howlFrameForbiddenAddress(host, true);
  if (typeof require !== "function") return true;
  var addrs = await require("dns").promises.lookup(host, { all: true });
  if (!addrs.length) return false;
  var localhost = host === "localhost";
  for (var i = 0; i < addrs.length; i++) {
    if (howlFrameForbiddenAddress(addrs[i].address, localhost)) return false;
    // The localhost opt-out reaches loopback only (127/8, ::1).
    if (localhost && !howlFrameIsLoopback(howlFrameAddrBytes(addrs[i].address))) return false;
  }
  // Pin this request to the full vetted set; never resolve again at connect time.
  u.howlFrameAddresses = addrs.map(function (a) { return { address: a.address, family: a.family }; });
  return true;
}

function howlFrameFetchRequest(u, init) {
  if (typeof require !== "function") return fetch(u.href, init);
  // Native requests ignore proxy environment variables, including Node 24's
  // NODE_USE_ENV_PROXY. agent:false also prevents pooled connections bypassing lookup.
  return new Promise(function (resolve, reject) {
    var options = { method: init.method, headers: init.headers, agent: false };
    if (u.howlFrameAddresses) options.lookup = function (host, opts, cb) {
      if (typeof opts === "function") { cb = opts; opts = {}; }
      var all = u.howlFrameAddresses.filter(function (a) {
        return !opts || !opts.family || opts.family === a.family || opts.family === "IPv" + a.family;
      });
      if (!all.length) return cb(new Error("CAPABILITY_DENIED: capability denied: network"));
      if (opts && opts.all) return cb(null, all.map(function (a) { return { address: a.address, family: a.family }; }));
      cb(null, all[0].address, all[0].family);
    };
    var req = require(u.protocol === "https:" ? "https" : "http").request(u, options, function (res) {
      var chunks = [];
      res.on("data", function (chunk) { chunks.push(chunk); });
      res.on("error", reject);
      res.on("end", function () { resolve({
        status: res.statusCode,
        headers: { get: function (name) { return res.headers[name.toLowerCase()]; } },
        text: async function () {
          var data = Buffer.concat(chunks);
          var encoding = String(res.headers["content-encoding"] || "").toLowerCase();
          if (encoding === "gzip") data = require("zlib").gunzipSync(data);
          else if (encoding === "deflate") data = require("zlib").inflateSync(data);
          else if (encoding === "br") data = require("zlib").brotliDecompressSync(data);
          return data.toString("utf8").replace(/^\uFEFF/, "");
        }
      }); });
    });
    req.on("error", reject);
    if (init.body !== undefined) req.write(init.body);
    req.end();
  });
}

async function howlFrameFetch(url, method, body, headers) {
  var u;
  // Browser-relative URLs resolve against the host page, then face the same
  // exact destination grant checks as absolute URLs. Node has no implicit base.
  var base = typeof process === "undefined" && typeof location !== "undefined" ? location.href : undefined;
  try { u = howlFrameFetchURL(url, base); } catch (e) { howlFrameFetchDeny(); }
  if (base && (u.username !== "" || u.password !== "")) howlFrameFetchDeny();
  if (!howlFrameFetchAllowed(u)) howlFrameFetchDeny();
  var init = { method: method, redirect: "manual", headers: Object.assign({}, headers || {}) };
  if (arguments.length >= 3) {
    init.body = body;
  }
  var first = u;
  for (var hop = 0; ; hop++) {
    if (!(await howlFrameFetchResolvedOk(u))) howlFrameFetchDeny();
    var pending = howlFrameFetchRequest(u, init);
    var r = await pending;
    if (r && r.type === "opaqueredirect") howlFrameFetchDeny();
    var loc = r && r.status >= 300 && r.status < 400 && r.headers && r.headers.get ? r.headers.get("location") : null;
    if (!loc) return r.text();
    if (hop >= 10) howlFrameFetchDeny();
    var previous = u;
    try { u = howlFrameFetchURL(loc, u); } catch (e) { howlFrameFetchDeny(); }
    if (previous.protocol === "https:" && u.protocol === "http:") howlFrameFetchDeny();
    var optHost = u.hostname.replace(/^\[|\]$/g, "");
    if ((/^\[.*\]$/.test(u.hostname) || /^\d+\.\d+\.\d+\.\d+$/.test(optHost) || optHost === "localhost") && howlFrameCanonHost(u.hostname) !== howlFrameCanonHost(first.hostname)) howlFrameFetchDeny();
    if (u.username !== "" || u.password !== "") howlFrameFetchDeny();
    if (howlFrameFetchOrigin(previous) !== howlFrameFetchOrigin(u)) {
      Object.keys(init.headers || {}).forEach(function (name) {
        if (howlFrameRedirectSafeHeaders.indexOf(String(name).toLowerCase()) < 0) delete init.headers[name];
      });
    }
    if (!howlFrameFetchAllowed(u)) howlFrameFetchDeny();
    if (r.status === 303 || (r.status === 301 || r.status === 302) && init.method === "POST") {
      init = { method: "GET", redirect: "manual" };
    }
  }
}

function howlFrameToInt(v) {
  if (typeof v === "number") {
    if (!Number.isFinite(v)) {
      throw new Error("CONVERSION_ERROR: cannot convert " + v + " to int");
    }
    var t = Math.trunc(v);
    if (t < Number.MIN_SAFE_INTEGER || t > Number.MAX_SAFE_INTEGER) {
      throw new Error("CONVERSION_ERROR: cannot convert " + v + " to int");
    }
    return t;
  }
  if (typeof v === "string") {
    var s = v.trim();
    if (!/^[+-]?\d+$/.test(s)) {
      throw new Error("CONVERSION_ERROR: cannot convert " + JSON.stringify(v) + " to int");
    }
    var n = Number(s);
    if (!Number.isInteger(n) || n < Number.MIN_SAFE_INTEGER || n > Number.MAX_SAFE_INTEGER) {
      throw new Error("CONVERSION_ERROR: cannot convert " + JSON.stringify(v) + " to int");
    }
    return n;
  }
  throw new Error("CONVERSION_ERROR: cannot convert " + howlFrameGoType(v) + " to int");
}
function howlFrameSafeInt(v) {
  if (!Number.isSafeInteger(v)) {
    throw new Error("RUNTIME_ERROR: integer result is outside the exact JavaScript integer range");
  }
  return v;
}
// howlFrameOperands applies the VM's operand rule (bugs.md #66): + joins two
// strings, and otherwise both operands must be numbers. A value of unknown
// type (from a dict of mixed values or parse_json) reaches here unchecked.
// The type names are the VM's (%T); JavaScript cannot tell 2.0 from 2, so a
// whole float is named int64.
function howlFrameGoType(v) {
  if (v === null || v === undefined) return "<nil>";
  if (typeof v === "number") return Number.isInteger(v) ? "int64" : "float64";
  if (typeof v === "string") return "string";
  if (typeof v === "boolean") return "bool";
  if (Array.isArray(v)) return "[]interface {}";
  return "map[string]interface {}";
}
function howlFrameOperands(op, a, b) {
  if (typeof a === "number" && typeof b === "number") return true;
  if (op === "+" && typeof a === "string" && typeof b === "string") return false;
  throw new Error("TYPE_ERROR: " + op + " requires numeric operands, got " + howlFrameGoType(a) + " and " + howlFrameGoType(b));
}
function howlFrameArith(op, a, b) {
  if (!howlFrameOperands(op, a, b)) return a + b;
  var v = op === "+" ? a + b : op === "-" ? a - b : a * b;
  if (typeof v === "number" && !Number.isSafeInteger(v) && Number.isInteger(a) && Number.isInteger(b)) {
    throw new Error("RUNTIME_ERROR: integer result is outside the exact JavaScript integer range");
  }
  return howlFrameFinite(op, a, b, v);
}
function howlFrameCompare(op, a, b) {
  var numbers = typeof a === "number" && typeof b === "number";
  if (!numbers && !(typeof a === "string" && typeof b === "string")) {
    throw new Error("TYPE_ERROR: " + op + " requires numeric operands, got " + howlFrameGoType(a) + " and " + howlFrameGoType(b));
  }
  return op === "<" ? a < b : op === ">" ? a > b : op === "<=" ? a <= b : a >= b;
}
// NUMERIC_CONTRACT section 7: float overflow is an error, not Infinity or NaN.
function howlFrameFloatArith(op, a, b) {
  if (!howlFrameOperands(op, a, b)) return a + b;
  return howlFrameFinite(op, a, b, op === "+" ? a + b : op === "-" ? a - b : a * b);
}
function howlFrameFinite(op, a, b, v) {
  if (typeof v === "number" && !Number.isFinite(v)) {
    throw new Error("RUNTIME_ERROR: floating-point overflow: " + a + " " + op + " " + b + " is not finite");
  }
  return v;
}
function howlFrameParseJSON(text) {
  // JavaScript numbers cannot hold every int64. When the engine exposes the
  // token source, reject only integer tokens that would lose precision. Without
  // it, fail closed on any integer-valued number outside the exact range:
  // an integer beyond 2^53 always decodes to such a value.
  return JSON.parse(text, function (key, value, context) {
    if (typeof value === "number" && !Number.isSafeInteger(value)) {
      var unsafe = context && typeof context.source === "string" ? /^-?\d+$/.test(context.source) : Number.isInteger(value);
      if (unsafe) {
        throw new Error("CONVERSION_ERROR: integer is outside the exact JavaScript integer range");
      }
    }
    return value;
  });
}
function howlFrameToFloat(v) {
  if (typeof v === "number") {
    if (!Number.isFinite(v)) {
      throw new Error("CONVERSION_ERROR: cannot convert " + v + " to float");
    }
    return v;
  }
  if (typeof v === "string") {
    var s = v.trim();
    if (s === "") {
      throw new Error("CONVERSION_ERROR: cannot convert \"\" to float");
    }
    var n = Number(s);
    if (Number.isNaN(n) || !Number.isFinite(n)) {
      throw new Error("CONVERSION_ERROR: cannot convert " + JSON.stringify(v) + " to float");
    }
    return n;
  }
  throw new Error("CONVERSION_ERROR: cannot convert " + howlFrameGoType(v) + " to float");
}
function howlFrameDiv(a, b) {
  var af = howlFrameToFloat(a);
  var bf = howlFrameToFloat(b);
  if (bf === 0) {
    throw new Error("RUNTIME_ERROR: division by zero");
  }
  var res = af / bf;
  if (!Number.isFinite(res)) {
    throw new Error("RUNTIME_ERROR: division produced an invalid floating-point result");
  }
  return res;
}
function howlFrameValueKind(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "list";
  return typeof v;
}
function howlFrameIsDict(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}
function howlFrameMapGet(dict, key) {
  if (!howlFrameIsDict(dict)) {
    throw new Error("TYPE_ERROR: map_get expected dict, got " + howlFrameValueKind(dict));
  }
  return Object.prototype.hasOwnProperty.call(dict, key) ? dict[key] : null;
}
function howlFrameMapSet(dict, key, val) {
  if (!howlFrameIsDict(dict)) {
    throw new Error("TYPE_ERROR: map_set expected dict, got " + howlFrameValueKind(dict));
  }
  if (key === "__proto__") {
    // Assignment would replace the prototype; a dict key is data.
    Object.defineProperty(dict, key, { value: val, writable: true, enumerable: true, configurable: true });
  } else {
    dict[key] = val;
  }
}
function howlFrameMapDelete(dict, key) {
  if (!howlFrameIsDict(dict)) {
    throw new Error("TYPE_ERROR: map_delete expected dict, got " + howlFrameValueKind(dict));
  }
  delete dict[key];
}
function howlFrameAppend(list, item) {
  if (!Array.isArray(list)) {
    throw new Error("TYPE_ERROR: append expected list, got " + howlFrameValueKind(list));
  }
  // Lists are values: append returns a copy, matching the VM.
  var out = list.slice();
  out.push(item);
  return out;
}
function howlFrameListIndex(idx) {
  if (typeof idx === "number" && Number.isInteger(idx)) return idx;
  if (typeof idx === "string" && /^[+-]?\d+$/.test(idx.trim())) return parseInt(idx.trim(), 10);
  throw new Error("TYPE_ERROR: list_get index must be a number, got " + howlFrameValueKind(idx));
}
function howlFrameListGet(list, idx) {
  if (!Array.isArray(list)) {
    throw new Error("TYPE_ERROR: list_get expected list, got " + howlFrameValueKind(list));
  }
  var i = howlFrameListIndex(idx);
  if (i < 0 || i >= list.length) return "";
  return list[i] ?? "";
}
function howlFrameListLen(list) {
  if (!Array.isArray(list)) {
    throw new Error("TYPE_ERROR: list_len expected list, got " + howlFrameValueKind(list));
  }
  return list.length;
}
function howlFrameElement(kind, el) {
  if (el === null || el === undefined || typeof el !== "object") {
    throw new Error("TYPE_ERROR: " + kind + " expected an element");
  }
  return el;
}
function howlFrameAttrName(name) {
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]*$/.test(name)) {
    throw new Error("INVALID_ATTRIBUTE_NAME: " + String(name));
  }
  return name;
}
function howlFrameDomQuery(selector) {
  if (typeof selector !== "string") throw new Error("TYPE_ERROR: dom_query expected a selector string");
  return document.querySelector(selector);
}
function howlFrameSetText(el, v) {
  howlFrameElement("set_text", el).textContent = v;
}
function howlFrameSetHTML(el, v) {
  howlFrameElement("set_html", el).innerHTML = v;
}
function howlFrameSetAttr(el, name, v) {
  howlFrameElement("set_attr", el).setAttribute(name, v);
}
function howlFrameToggleClass(el, name) {
  return howlFrameElement("toggle_class", el).classList.toggle(name);
}
function howlFrameOnEvent(el, type, fn) {
  howlFrameElement("on_event", el).addEventListener(type, fn);
}
function howlFrameDomValue(el) {
  return howlFrameElement("dom_value", el).value;
}
function howlFrameEventAttr(e, name) {
  name = howlFrameAttrName(name);
  var t = e && e.target;
  if (!t || typeof t.closest !== "function") return "";
  var found = t.closest("[" + name + "]");
  if (!found) return "";
  var v = found.getAttribute(name);
  return v === null ? "" : v;
}
function howlFrameEventKey(e) {
  return e && typeof e.key === "string" ? e.key : "";
}
function howlFrameEventPrevent(e) {
  if (e && typeof e.preventDefault === "function") e.preventDefault();
}
function howlFrameSetValue(el, v) {
  howlFrameElement("set_value", el).value = v === null || v === undefined ? "" : String(v);
}
function howlFrameDomChecked(el) {
  return howlFrameElement("dom_checked", el).checked === true;
}
function howlFrameSetChecked(el, b) {
  howlFrameElement("set_checked", el).checked = b === true;
}
function howlFrameDomFocus(el) {
  howlFrameElement("dom_focus", el).focus();
}
function howlFrameDomAttr(el, name) {
  var v = howlFrameElement("dom_attr", el).getAttribute(howlFrameAttrName(name));
  return v === null ? "" : v;
}
function howlFrameRemoveAttr(el, name) {
  howlFrameElement("remove_attr", el).removeAttribute(howlFrameAttrName(name));
}
function howlFrameDialogOpen(el) {
  el = howlFrameElement("dialog_open", el);
  if (!el.open) el.showModal();
}
function howlFrameDialogClose(el) {
  el = howlFrameElement("dialog_close", el);
  if (el.open) el.close();
}
function howlFrameHTMLEscape(kind, v) {
  if (typeof v !== "string") {
    throw new Error("TYPE_ERROR: " + kind + " expected string, got " + (v === null ? "null" : typeof v));
  }
  return v.replace(/[&<>"']/g, function (c) {
    switch (c) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&#34;";
      case "'": return "&#39;";
      default: return c;
    }
  });
}
function howlFrameEq(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) {
    return (a === null || a === undefined) && (b === null || b === undefined);
  }
  const collection = (v) => Array.isArray(v) || (typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null));
  if (collection(a) || collection(b)) return false;
  if (typeof a === "bigint" || typeof b === "bigint") {
    const num = (v) => typeof v === "bigint" || typeof v === "number";
    return num(a) && num(b) && a == b;
  }
  return a === b;
}
function howlFrameJSONCompareKeys(a, b) {
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    const x = a.codePointAt(i), y = b.codePointAt(j);
    if (x !== y) return x < y ? -1 : 1;
    i += x > 0xffff ? 2 : 1;
    j += y > 0xffff ? 2 : 1;
  }
  return a.length - b.length;
}
function howlFrameJSONString(s) {
  let out = "\"";
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) { out += s[i] + s[i + 1]; i++; continue; }
    }
    if (c >= 0xd800 && c <= 0xdfff) { out += "\\ufffd"; continue; }
    switch (c) {
      case 0x22: out += "\\\""; continue;
      case 0x5c: out += "\\\\"; continue;
      case 0x08: out += "\\b"; continue;
      case 0x0c: out += "\\f"; continue;
      case 0x0a: out += "\\n"; continue;
      case 0x0d: out += "\\r"; continue;
      case 0x09: out += "\\t"; continue;
    }
    if (c < 0x20 || c === 0x3c || c === 0x3e || c === 0x26 || c === 0x2028 || c === 0x2029) {
      out += "\\u" + c.toString(16).padStart(4, "0");
      continue;
    }
    out += s[i];
  }
  return out + "\"";
}
function howlFrameEncodeJSON(v) {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "bigint") return v.toString();
  if (typeof v === "number") {
    if (!Number.isFinite(v)) throw new Error("ENCODE_JSON_ERROR: json: unsupported value: " + (Number.isNaN(v) ? "NaN" : v > 0 ? "+Inf" : "-Inf"));
    return Object.is(v, -0) ? "-0" : JSON.stringify(v);
  }
  if (typeof v === "string") return howlFrameJSONString(v);
  if (ArrayBuffer.isView(v)) return "[" + Array.from(v).join(",") + "]";
  if (Array.isArray(v)) return "[" + v.map(howlFrameEncodeJSON).join(",") + "]";
  if (typeof v === "object") {
    const keys = Object.keys(v).sort(howlFrameJSONCompareKeys);
    return "{" + keys.map((k) => howlFrameJSONString(k) + ":" + howlFrameEncodeJSON(v[k])).join(",") + "}";
  }
  return JSON.stringify(v);
}
async function set_status(message, is_error) {
//line frontend.howl:4
{
let banner = howlFrameDomQuery("#status-banner");
//line frontend.howl:5
{
//line frontend.howl:6
if (howlFrameEq(message, "")) {
//line frontend.howl:7
{
howlFrameSetText(banner, "");
howlFrameSetAttr(banner, "style", "display: none;");
}
} else {
//line frontend.howl:11
{
howlFrameSetText(banner, message);
//line frontend.howl:13
if (howlFrameEq(is_error, "true")) {
howlFrameSetAttr(banner, "class", "status-banner status-error")
} else {
howlFrameSetAttr(banner, "class", "status-banner status-success")
};
howlFrameSetAttr(banner, "style", "display: block;");
}
};
}
};
}

async function render_note(note) {
//line frontend.howl:26
{
let id = howlFrameHTMLEscape("attr_escape", ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "id")));
let content = ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "content"));
let created_at = ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "created_at"));
let updated_at = ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "updated_at"));
let html = "";
//line frontend.howl:31
{
//line frontend.howl:32
html = (["<div class=\"note-card\" id=\"note-", id, "\">"]).join("");
//line frontend.howl:33
html = ([html, "<div class=\"note-header\"><span class=\"note-badge\">Note #", id, "</span><span class=\"note-timestamp\">", howlFrameHTMLEscape("html_escape", created_at), "</span></div>"]).join("");
//line frontend.howl:34
html = ([html, "<div class=\"note-body\" id=\"note-content-", id, "\">", howlFrameHTMLEscape("html_escape", content), "</div>"]).join("");
//line frontend.howl:35
html = ([html, "<div class=\"note-actions\">"]).join("");
//line frontend.howl:36
html = ([html, "<button class=\"btn btn-secondary\" data-note-id=\"", id, "\" onclick=\"start_edit(this.dataset.noteId)\">Edit</button>"]).join("");
//line frontend.howl:37
html = ([html, "<button class=\"btn btn-danger\" data-note-id=\"", id, "\" onclick=\"delete_note(this.dataset.noteId)\">Delete</button>"]).join("");
//line frontend.howl:38
html = ([html, "</div></div>"]).join("");
//line frontend.howl:39
return html;;
}
};
}

async function load_notes() {
//line frontend.howl:49
{
//line frontend.howl:50
(await set_status("Loading notes...", "false"));
//line frontend.howl:51
{
	let resp;
	let err = null;
	try {
		resp = (await howlFrameFetch("/api/notes", "GET"));
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		err = __howlFrameCaught;
	}
	if (err !== null) {
		//line frontend.howl:53
(await set_status("Failed to connect to HowlNotes server", "true"))
	} else {
		//line frontend.howl:55
{
	let json_resp;
	let parse_err = null;
	try {
		json_resp = howlFrameParseJSON(resp);
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		parse_err = __howlFrameCaught;
	}
	if (parse_err !== null) {
		//line frontend.howl:57
(await set_status("Received invalid response from server", "true"))
	} else {
		//line frontend.howl:59
{
let notes = howlFrameMapGet(json_resp, "notes");
let filter_text = howlFrameDomValue(howlFrameDomQuery("#search-input"));
let cards_html = "";
let count = 0;
//line frontend.howl:63
{
//line frontend.howl:64
for (let note of notes) {
//line frontend.howl:65
{
let content = ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "content"));
let id = ((_v) => _v == null ? "" : String(_v))(howlFrameMapGet(note, "id"));
let match = true;
//line frontend.howl:68
{
//line frontend.howl:69
if ((!howlFrameEq(filter_text, ""))) {
//line frontend.howl:70
if (howlFrameEq((howlFrameListLen((content).split(filter_text)) > 1), false)) {
//line frontend.howl:71
match = false
} else {
//line frontend.howl:72
{
}
}
} else {
//line frontend.howl:74
{
}
};
//line frontend.howl:76
if (match) {
//line frontend.howl:77
{
let card = (await render_note(note));
//line frontend.howl:78
{
//line frontend.howl:79
cards_html = ([cards_html, card]).join("");
//line frontend.howl:80
count = howlFrameSafeInt(count + 1);
}
}
} else {
//line frontend.howl:83
{
}
};
}
}
};
//line frontend.howl:90
if (howlFrameEq(count, 0)) {
howlFrameSetHTML(howlFrameDomQuery("#notes-container"), "<div class=\"empty-state\">No notes found. Create your first note above!</div>")
} else {
howlFrameSetHTML(howlFrameDomQuery("#notes-container"), cards_html)
};
//line frontend.howl:94
(await set_status("", "false"));
}
}
	}
}
	}
};
};
}

async function create_note() {
//line frontend.howl:106
{
let input = howlFrameDomQuery("#new-note-content");
let content = howlFrameDomValue(input);
//line frontend.howl:108
{
//line frontend.howl:109
if (howlFrameEq(content, "")) {
//line frontend.howl:110
(await set_status("Note content cannot be empty", "true"))
} else {
//line frontend.howl:111
if ((howlFrameListLen((content).split("")) > 10000)) {
//line frontend.howl:112
(await set_status("Note content exceeds 10,000 characters limit", "true"))
} else {
//line frontend.howl:113
{
//line frontend.howl:114
(await set_status("Saving note...", "false"));
//line frontend.howl:115
{
let req_body = howlFrameEncodeJSON({"content": content});
//line frontend.howl:116
{
	let resp;
	let err = null;
	try {
		resp = (await howlFrameFetch("/api/notes", "POST", req_body));
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		err = __howlFrameCaught;
	}
	if (err !== null) {
		//line frontend.howl:118
(await set_status("Failed to save note", "true"))
	} else {
		//line frontend.howl:120
{
	let json_resp;
	let parse_err = null;
	try {
		json_resp = howlFrameParseJSON(resp);
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		parse_err = __howlFrameCaught;
	}
	if (parse_err !== null) {
		//line frontend.howl:122
(await set_status("Server error while saving note", "true"))
	} else {
		//line frontend.howl:124
{
let err_msg = (await (async () => {
//line frontend.howl:124
if ((howlFrameMapGet(json_resp, "id") === null || howlFrameMapGet(json_resp, "id") === undefined)) {
//line frontend.howl:124
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:124
return "Unexpected server response";
} else {
//line frontend.howl:124
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:124
return "Unexpected server response";
} else {
//line frontend.howl:124
return howlFrameMapGet(json_resp, "error");
}
}
} else {
//line frontend.howl:124
if (howlFrameEq(howlFrameMapGet(json_resp, "id"), "")) {
//line frontend.howl:124
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:124
return "Unexpected server response";
} else {
//line frontend.howl:124
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:124
return "Unexpected server response";
} else {
//line frontend.howl:124
return howlFrameMapGet(json_resp, "error");
}
}
} else {
//line frontend.howl:124
return "";
}
}
})());
//line frontend.howl:125
if ((!howlFrameEq(err_msg, ""))) {
//line frontend.howl:126
(await set_status(err_msg, "true"))
} else {
//line frontend.howl:127
{
//line frontend.howl:128
input.value = "";
//line frontend.howl:129
(await set_status("Note created successfully!", "false"));
//line frontend.howl:130
(await load_notes());
}
}
}
	}
}
	}
}
};
}
}
};
}
};
}

async function start_edit(id) {
//line frontend.howl:146
{
let modal = howlFrameDomQuery("#edit-modal");
let id_input = howlFrameDomQuery("#edit-note-id");
let content_input = howlFrameDomQuery("#edit-note-content");
//line frontend.howl:149
{
howlFrameSetAttr(id_input, "value", id);
//line frontend.howl:151
{
let content_node = (await document.getElementById((["note-content-", id]).join("")));
//line frontend.howl:152
content_input.value = content_node.textContent
};
howlFrameSetAttr(modal, "style", "display: flex;");
//line frontend.howl:155
(await content_input.focus());
}
};
}

async function cancel_edit() {
//line frontend.howl:163
{
let modal = howlFrameDomQuery("#edit-modal");
//line frontend.howl:164
{
howlFrameSetAttr(modal, "style", "display: none;");
//line frontend.howl:166
{
let input = howlFrameDomQuery("#new-note-content");
//line frontend.howl:166
(await input.focus())
};
//line frontend.howl:167
(await set_status("", "false"));
}
};
}

async function save_edit() {
//line frontend.howl:173
{
let id = howlFrameDomValue(howlFrameDomQuery("#edit-note-id"));
let content = howlFrameDomValue(howlFrameDomQuery("#edit-note-content"));
//line frontend.howl:175
{
//line frontend.howl:176
if (howlFrameEq(content, "")) {
//line frontend.howl:177
(await set_status("Note content cannot be empty", "true"))
} else {
//line frontend.howl:178
if ((howlFrameListLen((content).split("")) > 10000)) {
//line frontend.howl:179
(await set_status("Note content exceeds 10,000 characters limit", "true"))
} else {
//line frontend.howl:180
{
//line frontend.howl:181
(await set_status("Updating note...", "false"));
//line frontend.howl:182
{
let req_body = howlFrameEncodeJSON({"id": id, "content": content});
//line frontend.howl:183
{
	let resp;
	let err = null;
	try {
		resp = (await howlFrameFetch("/api/notes", "PUT", req_body));
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		err = __howlFrameCaught;
	}
	if (err !== null) {
		//line frontend.howl:185
(await set_status("Failed to update note", "true"))
	} else {
		//line frontend.howl:187
{
	let json_resp;
	let parse_err = null;
	try {
		json_resp = howlFrameParseJSON(resp);
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		parse_err = __howlFrameCaught;
	}
	if (parse_err !== null) {
		//line frontend.howl:189
(await set_status("Server error while updating note", "true"))
	} else {
		//line frontend.howl:191
{
let err_msg = (await (async () => {
//line frontend.howl:191
if ((howlFrameMapGet(json_resp, "id") === null || howlFrameMapGet(json_resp, "id") === undefined)) {
//line frontend.howl:191
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:191
return "Unexpected server response";
} else {
//line frontend.howl:191
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:191
return "Unexpected server response";
} else {
//line frontend.howl:191
return howlFrameMapGet(json_resp, "error");
}
}
} else {
//line frontend.howl:191
if (howlFrameEq(howlFrameMapGet(json_resp, "id"), id)) {
//line frontend.howl:191
return "";
} else {
//line frontend.howl:191
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:191
return "Unexpected server response";
} else {
//line frontend.howl:191
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:191
return "Unexpected server response";
} else {
//line frontend.howl:191
return howlFrameMapGet(json_resp, "error");
}
}
}
}
})());
//line frontend.howl:192
if ((!howlFrameEq(err_msg, ""))) {
//line frontend.howl:193
(await set_status(err_msg, "true"))
} else {
//line frontend.howl:194
{
//line frontend.howl:195
(await cancel_edit());
//line frontend.howl:196
(await set_status("Note updated successfully!", "false"));
//line frontend.howl:197
(await load_notes());
}
}
}
	}
}
	}
}
};
}
}
};
}
};
}

async function delete_note(id) {
//line frontend.howl:213
{
//line frontend.howl:214
(await set_status("Deleting note...", "false"));
//line frontend.howl:215
{
let req_body = howlFrameEncodeJSON({"id": id});
//line frontend.howl:216
{
	let resp;
	let err = null;
	try {
		resp = (await howlFrameFetch("/api/notes", "DELETE", req_body));
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		err = __howlFrameCaught;
	}
	if (err !== null) {
		//line frontend.howl:218
(await set_status("Failed to delete note", "true"))
	} else {
		//line frontend.howl:220
{
	let json_resp;
	let parse_err = null;
	try {
		json_resp = howlFrameParseJSON(resp);
	} catch (__howlFrameCaught) {
		if (__howlFrameCaught && __howlFrameCaught.howlFrameExit) throw __howlFrameCaught;
		parse_err = __howlFrameCaught;
	}
	if (parse_err !== null) {
		//line frontend.howl:222
(await set_status("Server error while deleting note", "true"))
	} else {
		//line frontend.howl:224
{
let err_msg = (await (async () => {
//line frontend.howl:224
if ((howlFrameMapGet(json_resp, "deleted") === null || howlFrameMapGet(json_resp, "deleted") === undefined)) {
//line frontend.howl:224
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:224
return "Unexpected server response";
} else {
//line frontend.howl:224
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:224
return "Unexpected server response";
} else {
//line frontend.howl:224
return howlFrameMapGet(json_resp, "error");
}
}
} else {
//line frontend.howl:224
if (howlFrameEq(howlFrameMapGet(json_resp, "deleted"), id)) {
//line frontend.howl:224
return "";
} else {
//line frontend.howl:224
if ((howlFrameMapGet(json_resp, "error") === null || howlFrameMapGet(json_resp, "error") === undefined)) {
//line frontend.howl:224
return "Unexpected server response";
} else {
//line frontend.howl:224
if (howlFrameEq(howlFrameMapGet(json_resp, "error"), "")) {
//line frontend.howl:224
return "Unexpected server response";
} else {
//line frontend.howl:224
return howlFrameMapGet(json_resp, "error");
}
}
}
}
})());
//line frontend.howl:225
if ((!howlFrameEq(err_msg, ""))) {
//line frontend.howl:226
(await set_status(err_msg, "true"))
} else {
//line frontend.howl:227
{
//line frontend.howl:228
(await set_status("Note deleted successfully!", "false"));
//line frontend.howl:229
(await load_notes());
}
}
}
	}
}
	}
}
};
};
}

;(async () => {
howlFrameOnEvent(howlFrameDomQuery("#create-btn"), "click", async (e) => {
//line frontend.howl:240
(await create_note())
});
howlFrameOnEvent(howlFrameDomQuery("#search-input"), "input", async (e) => {
//line frontend.howl:244
(await load_notes())
});
howlFrameOnEvent(howlFrameDomQuery("#refresh-btn"), "click", async (e) => {
//line frontend.howl:248
(await load_notes())
});
howlFrameOnEvent(howlFrameDomQuery("#save-edit-btn"), "click", async (e) => {
//line frontend.howl:252
(await save_edit())
});
howlFrameOnEvent(howlFrameDomQuery("#cancel-edit-btn"), "click", async (e) => {
//line frontend.howl:256
(await cancel_edit())
});
howlFrameOnEvent(howlFrameDomQuery("#edit-modal"), "keydown", async (e) => {
//line frontend.howl:260
{
let content_input = howlFrameDomQuery("#edit-note-content");
let save_button = howlFrameDomQuery("#save-edit-btn");
//line frontend.howl:262
{
//line frontend.howl:263
if (howlFrameEq(e.key, "Escape")) {
//line frontend.howl:264
{
//line frontend.howl:264
(await cancel_edit());
//line frontend.howl:264
(await e.preventDefault());
//line frontend.howl:264
e.returnValue = false;
}
} else {
//line frontend.howl:265
e.returnValue = true
};
//line frontend.howl:267
if (howlFrameEq(e.key, "Tab")) {
//line frontend.howl:268
{
//line frontend.howl:269
if (e.shiftKey) {
//line frontend.howl:270
if (howlFrameEq(e.target, content_input)) {
//line frontend.howl:271
{
//line frontend.howl:271
(await save_button.focus());
//line frontend.howl:271
(await e.preventDefault());
//line frontend.howl:271
e.returnValue = false;
}
} else {
//line frontend.howl:272
e.returnValue = true
}
} else {
//line frontend.howl:274
if (howlFrameEq(e.target, save_button)) {
//line frontend.howl:275
{
//line frontend.howl:275
(await content_input.focus());
//line frontend.howl:275
(await e.preventDefault());
//line frontend.howl:275
e.returnValue = false;
}
} else {
//line frontend.howl:276
e.returnValue = true
}
};
}
} else {
//line frontend.howl:280
e.returnValue = true
};
}
}
});
//line frontend.howl:287
(await load_notes())

})().catch((err) => {
  console.error(err && err.message ? err.message : err);
  if (typeof process !== "undefined" && typeof process.exit === "function") {
    process.exit(1);
  } else {
    throw err;
  }
});
