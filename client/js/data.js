// =====================================================================================
// Farming reference data and the disease detection model used by the website.
// Fertiliser rates and the weather forecast are SAMPLE values for this project and must be
// checked against official sources (e.g. the BARC Fertilizer Recommendation Guide) before real use.
// =====================================================================================
const CROPS = ["Rice (Aman)", "Potato", "Tomato", "Jute", "Wheat"]
const DETECT_CROPS = ["Rice (Aman)", "Potato", "Tomato", "Wheat"]
const PROBLEM_TYPES = ["Disease", "Pest", "Nutrient", "Weather damage", "Other"]
const DISTRICTS = ["Bogura", "Joypurhat", "Rangpur", "Rajshahi", "Dinajpur"]
const ALERT_TYPES = ["Pest outbreak", "Disease outbreak", "Weather"]
const FORUM_CROPS = ["Rice", "Potato", "Tomato", "Wheat", "Jute", "Other"]
const STATUSES = ["Submitted", "Under review", "More information needed", "Answered", "Closed"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

// ---------- Crop library ----------
const LIBRARY = [
  { id: "brown-spot", title: "Brown spot of rice", crop: "Rice", type: "Disease",
    symptoms: "Small oval brown spots on the leaves, often with a grey centre. Badly affected leaves dry out.",
    cause: "A fungus. It is worse on poor soil and where the crop is short of potash.",
    treatment: "Apply balanced fertiliser, especially potash. If the disease is severe, ask your officer which fungicide is suitable.",
    prevention: "Use healthy, treated seed. Keep fertiliser balanced through the season." },
  { id: "late-blight", title: "Late blight of potato", crop: "Potato", type: "Disease",
    symptoms: "Dark, water-soaked patches on leaves. In damp weather a white growth appears under the leaf.",
    cause: "A water mould that spreads fast in cool, damp and foggy weather.",
    treatment: "Remove badly affected plants. Ask your officer about a recommended fungicide straight away, because it spreads quickly.",
    prevention: "Plant certified seed tubers, keep good spacing and avoid watering late in the day." },
  { id: "bph", title: "Brown planthopper", crop: "Rice", type: "Pest",
    symptoms: "Small brown insects at the base of the plants. Plants turn yellow and dry in round patches.",
    cause: "A sap-sucking insect. Dense planting and too much urea help it multiply.",
    treatment: "Drain the field for a few days and stop extra urea. Talk to your officer before spraying.",
    prevention: "Use wider spacing, balanced nitrogen and a resistant variety where available." },
  { id: "fruit-borer", title: "Tomato fruit borer", crop: "Tomato", type: "Pest",
    symptoms: "Round holes in the fruit, with a caterpillar feeding inside.",
    cause: "The caterpillar of a moth that lays eggs on the plant.",
    treatment: "Pick and destroy damaged fruit and caterpillars by hand. Pheromone traps help to catch the moths.",
    prevention: "Rotate crops and keep the field free of old plant remains." },
  { id: "leaf-rust", title: "Leaf rust of wheat", crop: "Wheat", type: "Disease",
    symptoms: "Small orange-brown powdery spots on the leaves that rub off on your fingers.",
    cause: "A fungus carried by wind. Mild, humid nights help it spread.",
    treatment: "Ask your officer about a suitable fungicide and check nearby plants every few days.",
    prevention: "Grow a resistant variety and sow on time." },
  { id: "nitrogen", title: "Nitrogen shortage", crop: "Rice", type: "Nutrient",
    symptoms: "Older, lower leaves turn pale yellow first, starting from the tip. Plants stay short.",
    cause: "Too little nitrogen in the soil, or fertiliser washed away by heavy rain.",
    treatment: "Apply the next urea dose on time, in moist soil. Do not apply more than the recommended amount.",
    prevention: "Follow the split urea plan in the fertiliser calculator." },
]

// ---------- Crop calendar: activity and months (1 = January) ----------
const CALENDAR = {
  "Rice (Aman)": { season: "Kharif-2", acts: [["Seedbed and land preparation", [6, 7]], ["Transplanting", [7, 8]], ["Fertilising", [8, 9]], ["Irrigation when dry", [8, 9, 10]], ["Harvesting", [11, 12]]] },
  Potato: { season: "Rabi", acts: [["Land preparation", [10, 11]], ["Planting", [11, 12]], ["Fertilising and earthing up", [12, 1]], ["Irrigation", [12, 1, 2]], ["Harvesting", [2, 3]]] },
  Tomato: { season: "Rabi", acts: [["Seedbed", [9, 10]], ["Transplanting", [10, 11]], ["Fertilising", [11, 12]], ["Irrigation", [11, 12, 1, 2]], ["Harvesting", [1, 2, 3]]] },
  Wheat: { season: "Rabi", acts: [["Land preparation", [10, 11]], ["Sowing", [11, 12]], ["Irrigation", [12, 1, 2]], ["Harvesting", [3, 4]]] },
  Jute: { season: "Kharif-1", acts: [["Land preparation", [3]], ["Sowing", [3, 4]], ["Weeding and thinning", [4, 5]], ["Fertilising", [5]], ["Harvesting", [7, 8]]] },
}

// ---------- Diseases the detector can recognise ----------
const DISEASES = {
  "Rice (Aman)": [
    { name: "Brown spot", article: "brown-spot", signs: "Oval brown spots with grey centres on the leaves.", treatment: ["Remove the worst affected leaves.", "Apply potash fertiliser if the crop is short of it.", "Ask your officer which fungicide to use if it keeps spreading."], prevention: "Use healthy, treated seed and balanced fertiliser." },
    { name: "Rice blast", signs: "Diamond-shaped spots with grey centres and brown edges.", treatment: ["Stop extra urea for now.", "Keep water standing in the field if you can.", "Ask your officer about a suitable fungicide straight away."], prevention: "Grow a resistant variety and avoid too much nitrogen." },
    { name: "Bacterial leaf blight", signs: "Yellow to straw-coloured stripes from the leaf tip down the edges.", treatment: ["Drain the field for a few days.", "Stop extra urea.", "Ask your officer before using any chemical."], prevention: "Use clean seed and avoid damaging plants when transplanting." },
  ],
  Potato: [
    { name: "Late blight", article: "late-blight", signs: "Dark, water-soaked patches, with white growth under the leaf in damp weather.", treatment: ["Remove and destroy badly affected plants.", "Ask your officer about a fungicide today, because it spreads within days.", "Avoid watering late in the day."], prevention: "Plant certified seed tubers and keep good spacing." },
    { name: "Early blight", signs: "Brown spots with rings, like a target, on older leaves.", treatment: ["Remove affected lower leaves.", "Ask your officer about a suitable fungicide."], prevention: "Rotate crops and use balanced fertiliser." },
    { name: "Potato leaf roll virus", signs: "Leaves roll upward and turn pale and stiff.", treatment: ["Remove infected plants with their tubers.", "Control aphids, which spread the virus. Ask your officer how."], prevention: "Use certified virus-free seed tubers." },
  ],
  Tomato: [
    { name: "Early blight", signs: "Brown spots with rings on the lower leaves.", treatment: ["Remove spotted lower leaves.", "Water at the base, not over the leaves.", "Ask your officer about a fungicide if it spreads."], prevention: "Rotate crops and stake plants so the leaves stay dry." },
    { name: "Tomato leaf curl virus", signs: "Leaves curl upward, stay small and turn yellow at the edges.", treatment: ["Remove infected plants early.", "Control whiteflies, which spread the virus. Ask your officer how."], prevention: "Use resistant varieties and net-covered seedbeds." },
    { name: "Septoria leaf spot", signs: "Many small round spots with dark edges and pale centres.", treatment: ["Remove affected leaves.", "Ask your officer about a suitable fungicide."], prevention: "Keep the field free of old plant remains." },
  ],
  Wheat: [
    { name: "Leaf rust", article: "leaf-rust", signs: "Small orange-brown powdery spots on the leaves.", treatment: ["Ask your officer about a suitable fungicide.", "Check nearby plants every few days."], prevention: "Grow a resistant variety and sow on time." },
    { name: "Spot blotch", signs: "Dark brown oval spots that join into large patches.", treatment: ["Ask your officer about a suitable fungicide.", "Make sure the crop has enough potash."], prevention: "Use treated seed and balanced fertiliser." },
    { name: "Wheat blast", signs: "Bleached heads with dark spots on the stem just below them.", treatment: ["Report it to your officer straight away.", "Do not use seed from this field."], prevention: "Use a resistant variety and treated seed." },
  ],
}

// ---------- Fertiliser calculator (sample rates in kg per hectare) ----------
const HECTARE = { decimal: 0.004047, bigha: 0.13355, acre: 0.4047 }
const UNIT_NAME = { decimal: "Decimal", bigha: "Bigha (33 decimal)", acre: "Acre" }
const FERT_NAME = { Urea: "Urea", TSP: "TSP (phosphate)", MoP: "MoP (potash)", Gypsum: "Gypsum (sulphur)" }
const FERT = {
  "Rice (Aman)": { rates: { Urea: 165, TSP: 52, MoP: 82, Gypsum: 60 }, plan: { Urea: [[1 / 3, "about 15 days after transplanting"], [1 / 3, "about 30 days after transplanting"], [1 / 3, "about 45 days after transplanting"]], TSP: [[1, "at final land preparation"]], MoP: [[1, "at final land preparation"]], Gypsum: [[1, "at final land preparation"]] } },
  Potato: { rates: { Urea: 325, TSP: 220, MoP: 250, Gypsum: 120 }, plan: { Urea: [[1 / 2, "at planting"], [1 / 2, "at earthing up, about 30 days after planting"]], TSP: [[1, "at planting"]], MoP: [[1, "at planting"]], Gypsum: [[1, "at planting"]] } },
  Tomato: { rates: { Urea: 550, TSP: 450, MoP: 250 }, plan: { Urea: [[1 / 3, "about 10 days after transplanting"], [1 / 3, "about 25 days after transplanting"], [1 / 3, "about 40 days after transplanting"]], TSP: [[1, "at final land preparation"]], MoP: [[1 / 2, "at final land preparation"], [1 / 2, "about 25 days after transplanting"]] } },
  Wheat: { rates: { Urea: 220, TSP: 180, MoP: 50, Gypsum: 120 }, plan: { Urea: [[2 / 3, "at final land preparation"], [1 / 3, "at first irrigation, about 20 days after sowing"]], TSP: [[1, "at final land preparation"]], MoP: [[1, "at final land preparation"]], Gypsum: [[1, "at final land preparation"]] } },
  Jute: { rates: { Urea: 200, TSP: 50, MoP: 60 }, plan: { Urea: [[1 / 2, "at sowing"], [1 / 2, "about 45 days after sowing"]], TSP: [[1, "at sowing"]], MoP: [[1, "at sowing"]] } },
}

/** Fertiliser amounts for a crop and land size. Returns rows of { fertiliser, total, doses }. */
function fertiliserPlan(crop, size, unit) {
  const info = FERT[crop]
  const hectares = size * HECTARE[unit]
  return Object.keys(info.rates).map(f => {
    const total = info.rates[f] * hectares
    return { fertiliser: FERT_NAME[f], total, doses: info.plan[f].map(([share, when]) => ({ amount: total * share, when })) }
  })
}

function kg(value) {
  if (value < 1) return Math.round(value * 1000) + " g"
  if (value >= 10) return Math.round(value) + " kg"
  return Math.round(value * 10) / 10 + " kg"
}

// ---------- Weather: sample forecast, used only if the live forecast (/api/weather) fails ----------
const WX = { max: [28, 26, 25, 26, 28], min: [17, 16, 15, 16, 18], hum: [78, 88, 91, 86, 74], rain: [10, 20, 35, 15, 5] }
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

function forecast(district) {
  const k = Math.max(0, DISTRICTS.indexOf(district))
  return [0, 1, 2, 3, 4].map(i => {
    const j = (i + k) % 5
    const day = new Date(Date.now() + i * 86400000)
    const w = { label: i === 0 ? "Today" : WEEKDAY[day.getDay()], max: WX.max[j] + (k % 2), min: WX.min[j] - (k > 2 ? 1 : 0), hum: WX.hum[j], rain: WX.rain[j] }
    w.sky = w.rain >= 30 ? "Showers likely" : w.hum >= 88 ? "Foggy morning" : w.hum >= 80 ? "Partly cloudy" : "Sunny"
    w.icon = w.rain >= 30 ? "rain" : w.hum >= 88 ? "fog" : w.hum >= 80 ? "cloud" : "sun"
    return w
  })
}

const RISK_RULES = [
  { crop: "Potato", disease: "Late blight", why: "cool nights and humidity of 85% or more", advice: "Check leaves for dark patches every day and ask your officer about protective spraying.", test: w => w.min >= 10 && w.min <= 20 && w.hum >= 85 },
  { crop: "Tomato", disease: "Early blight", why: "warm days with humidity of 88% or more", advice: "Remove spotted lower leaves and keep the leaves dry when watering.", test: w => w.max >= 24 && w.max <= 30 && w.hum >= 88 },
  { crop: "Rice (Aman)", disease: "Brown planthopper", why: "warm days with humidity of 78% or more", advice: "Check the base of the plants every two days and avoid extra urea.", test: w => w.max >= 27 && w.hum >= 78 },
  { crop: "Wheat", disease: "Leaf rust", why: "mild nights with humidity of 90% or more", advice: "Look for orange powdery spots on the leaves this week.", test: w => w.min >= 15 && w.min <= 20 && w.hum >= 90 },
]

/** Disease risk for a 5-day forecast (from the server's live weather, or the sample forecast). */
function risks(days) {
  return RISK_RULES.map(rule => {
    const n = days.filter(rule.test).length
    return { crop: rule.crop, disease: rule.disease, why: rule.why, advice: rule.advice, days: n, level: n >= 2 ? "High" : n === 1 ? "Medium" : "Low" }
  }).sort((a, b) => b.days - a.days)
}

// =====================================================================================
// AI crop disease detection
// NOTE: this project SIMULATES the AI model. It reads basic colour information from the photo
// and picks a likely disease from the list for the chosen crop. A real version would send the
// photo to a model trained on labelled leaf images (for example the PlantVillage dataset).
// =====================================================================================
function imageStats(src) {
  return new Promise(resolve => {
    const fallback = () => resolve({ green: 0, brown: 0.1, hash: src.length })
    const img = new Image()
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas")
        canvas.width = canvas.height = 48
        const ctx = canvas.getContext("2d")
        ctx.drawImage(img, 0, 0, 48, 48)
        const data = ctx.getImageData(0, 0, 48, 48).data
        let green = 0, brown = 0, hash = 7
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2]
          hash = (hash * 31 + r * 3 + g * 5 + b * 7) >>> 0
          if (g > r + 12 && g > b + 12) green++
          else if (r > g && g > b && r - b > 45) brown++
        }
        const pixels = data.length / 4
        resolve({ green: green / pixels, brown: brown / pixels, hash })
      } catch (e) {
        fallback()
      }
    }
    img.onerror = fallback
    img.src = src
  })
}

async function analyseLeaf(crop, src, isSample) {
  const list = DISEASES[crop]
  const stats = await imageStats(src)
  if (!isSample && stats.brown < 0.02 && stats.green > 0.5) {
    const confidence = 80 + (stats.hash % 16)
    return { crop, healthy: true, confidence, info: null,
      predictions: [{ name: "Healthy leaf", confidence }, { name: list[0].name, confidence: 100 - confidence }] }
  }
  const index = isSample ? 0 : stats.hash % list.length
  const confidence = isSample ? 88 : 58 + (stats.hash % 38)
  const rest = 100 - confidence
  const second = Math.round(rest * 0.65)
  return {
    crop, healthy: false, confidence, info: list[index],
    predictions: [
      { name: list[index].name, confidence },
      { name: list[(index + 1) % list.length].name, confidence: second },
      { name: list[(index + 2) % list.length].name, confidence: rest - second },
    ],
  }
}

/** Draw a sample diseased leaf, for demos without a real photo. */
function sampleLeaf() {
  const canvas = document.createElement("canvas")
  canvas.width = 360
  canvas.height = 260
  const x = canvas.getContext("2d")
  x.fillStyle = "#EEF3E8"
  x.fillRect(0, 0, 360, 260)
  x.translate(180, 130)
  x.rotate(-0.35)
  x.fillStyle = "#4E8F3A"
  x.beginPath(); x.ellipse(0, 0, 150, 62, 0, 0, Math.PI * 2); x.fill()
  x.strokeStyle = "#3A6E2B"
  x.lineWidth = 3
  x.beginPath(); x.moveTo(-150, 0); x.lineTo(150, 0); x.stroke()
  x.lineWidth = 1.5
  for (let i = -110; i <= 110; i += 36) {
    x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 28, -40); x.moveTo(i, 0); x.lineTo(i + 28, 40); x.stroke()
  }
  for (const [a, b, r] of [[-90, -22, 9], [-40, 18, 12], [10, -28, 8], [55, 14, 11], [95, -12, 7], [-15, 38, 6], [120, 22, 5]]) {
    x.fillStyle = "#7A4A1C"
    x.beginPath(); x.ellipse(a, b, r * 1.4, r, 0, 0, Math.PI * 2); x.fill()
    x.fillStyle = "#B9A27A"
    x.beginPath(); x.ellipse(a, b, r * 0.6, r * 0.4, 0, 0, Math.PI * 2); x.fill()
  }
  return canvas.toDataURL("image/png")
}

/** Shrink a photo to at most 800 px and JPEG quality 0.7 before saving it. */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Choose an image file, such as a JPEG or PNG photo."))
    if (file.size > 8 * 1024 * 1024) return reject(new Error("This photo is larger than 8 MB. Choose a smaller one."))
    const reader = new FileReader()
    reader.onerror = () => reject(new Error("This photo could not be read. Try another one."))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error("This photo could not be read. Try another one."))
      img.onload = () => {
        const scale = Math.min(1, 800 / Math.max(img.width, img.height))
        const canvas = document.createElement("canvas")
        canvas.width = Math.round(img.width * scale)
        canvas.height = Math.round(img.height * scale)
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL("image/jpeg", 0.7))
      }
      img.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}
