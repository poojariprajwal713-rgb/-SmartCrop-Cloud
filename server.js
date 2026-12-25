const cloudDB = require("./database");

const express = require("express");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");
const session = require("express-session");

const app = express();
const PORT = process.env.PORT || 3000;
if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}
// ---------------- BASIC SETUP ----------------

// Startup and public assets must remain available even if the database
// is slow. Session and auth-version checks still run for every API request.
app.get("/api/health", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    success: true,
    message: "SmartCrop server is working"
  });
});

app.get("/", (req, res, next) => {
  if (req.query.sc_ready === "1") return next();
  res.set("Cache-Control", "no-store");
  res.redirect("/loading.html");
});

// SMARTCROP PERFORMANCE V2 - compress only public, non-personal assets.
const publicDir = path.join(__dirname, "public");
const staticGzip = new Map();
const gzipSync = require("node:zlib").gzipSync;

app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const name = req.path === "/" && req.query.sc_ready === "1"
        ? "index.html" : req.path.slice(1);
    if (!/^[a-z0-9_-]+\.(?:js|css)$/i.test(name) &&
        !["index.html", "loading.html"].includes(name)) return next();
    if (name === "sw.js") return next();

    res.vary("Accept-Encoding");
    if (req.headers.range || req.acceptsEncodings("gzip", "identity") !== "gzip") {
        return next();
    }

    const file = path.join(publicDir, name);
    let stat;
    try {
        stat = fs.statSync(file);
        if (!stat.isFile()) return next();
    } catch (_) {
        return next();
    }

    let cached = staticGzip.get(name);
    try {
        if (!cached || cached.mtime !== stat.mtimeMs || cached.size !== stat.size) {
            cached = {
                mtime: stat.mtimeMs,
                size: stat.size,
                body: gzipSync(fs.readFileSync(file), { level: 5 })
            };
            // Bounded cache of code and public HTML only.
            if (staticGzip.size >= 64 && !staticGzip.has(name)) {
                staticGzip.delete(staticGzip.keys().next().value);
            }
            staticGzip.set(name, cached);
        }
    } catch (_) {
        return next();
    }
    res.set("Cache-Control", name.endsWith(".html") ? "no-store" : "public, max-age=0, must-revalidate");
    res.type(path.extname(name));
    res.set("Content-Encoding", "gzip");
    return res.send(cached.body);
});

app.use(express.static(publicDir, {
  setHeaders(res, filePath) {
    if (/\.html$/i.test(filePath) || /(?:sw\.js|manifest\.json)$/i.test(filePath)) {
      res.setHeader("Cache-Control", "no-store");
    } else {
      const relativePath = path.relative(publicDir, filePath).split(path.sep).join("/");
      if (/^(?:images\/crops|release-photos)\/[a-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/i.test(relativePath)) {
        // Stable public agricultural photos: revalidate after six hours.
        res.setHeader("Cache-Control", "public, max-age=21600");
      }
    }
  }
}));

app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new (require("connect-pg-simple")(session))({
        pool: cloudDB,
        tableName: "session",
        createTableIfMissing: false
    }),
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production"
    }
  })
);

// SMARTCROP SESSION SECURITY
app.use(async (req, res, next) => {
    if (!req.session?.user) {
        return next();
    }

    try {
        const result = await cloudDB.query(
            "SELECT auth_version FROM public.users WHERE id = $1",
            [req.session.user.id]
        );

        const user = result.rows[0];

        if (!user ||
            user.auth_version !== (req.session.authVersion ?? 0)) {

            return req.session.destroy(error => {
                if (error) {
                    return res.status(503).json({
                        success: false,
                        message: "Session verification failed."
                    });
                }

                res.clearCookie("connect.sid", { path: "/" });

                if (req.path.startsWith("/api/")) {
                    return res.status(401).json({
                        success: false,
                        message: "Session expired. Please login again."
                    });
                }

                return res.redirect("/");
            });
        }

        next();

    } catch (error) {
        return res.status(503).json({
            success: false,
            message: "Session verification unavailable."
        });
    }
});

app.use("/api/farm-rentals", require("./farm-rentals"));

app.use("/api/farm-discovery", require("./farm-discovery"));

// ---------------- USER DATABASE ----------------

const usersFile = process.env.USERS_FILE || path.join(__dirname, "users.json");

function readUsers() {
  try {
    if (!fs.existsSync(usersFile)) {
      fs.writeFileSync(usersFile, "[]");
    }

    return JSON.parse(fs.readFileSync(usersFile, "utf8"));
  } catch (error) {
    console.error("User database error:", error);
    return [];
  }
}

function saveUsers(users) {
  fs.writeFileSync(usersFile, JSON.stringify(users, null, 2));
}

app.use("/api", require("./password-recovery"));

// ---------------- REGISTER API ----------------

app.post("/api/register", async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const mobile = String(req.body.mobile || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");

    if (!name || !mobile || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Please fill in all fields."
      });
    }

    if (!/^[0-9]{10}$/.test(mobile)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit mobile number."
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters."
      });
    }

    const existingUser = (await cloudDB.query("SELECT id FROM public.users WHERE email = $1 OR mobile = $2", [email, mobile])).rows[0];

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email or mobile number is already registered."
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const newUser = {
      id: require("crypto").randomUUID(),
      name,
      mobile,
      email,
      password: hashedPassword,
      createdAt: new Date().toISOString()
    };

    await cloudDB.query("INSERT INTO public.users (id,name,mobile,email,password,created_at) VALUES ($1,$2,$3,$4,$5,$6)", [newUser.id,newUser.name,newUser.mobile,newUser.email,newUser.password,newUser.createdAt]);

    req.session.authVersion = 0;
    req.session.user = {
      id: newUser.id,
      name: newUser.name,
      mobile: newUser.mobile,
      email: newUser.email
    };

    res.status(201).json({
      success: true,
      message: "Registration successful!",
      user: req.session.user
    });

  } catch (error) {
    if (error.code === "23505") { return res.status(409).json({success:false,message:"Email or mobile number is already registered."}); } console.error("Registration error:", error.code || error.name);
    res.status(500).json({
      success: false,
      message: "Registration failed. Please try again."
    });
  }
});

// ---------------- LOGIN API ----------------

app.post("/api/login", async (req, res) => {
  try {
    const identifier = String(req.body.identifier || "")
      .trim()
      .toLowerCase();

    const password = String(req.body.password || "");

    if (!identifier || !password) {
      return res.status(400).json({
        success: false,
        message: "Enter your email or mobile number and password."
      });
    }

    const user = (await cloudDB.query("SELECT * FROM public.users WHERE email = $1 OR mobile = $1", [identifier])).rows[0];

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account not found. Please register first."
      });
    }

    const passwordCorrect = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password."
      });
    }

    req.session.authVersion = user.auth_version;
    req.session.user = {
      id: user.id,
      name: user.name,
      mobile: user.mobile,
      email: user.email
    };

    res.json({
      success: true,
      message: "Login successful!",
      user: req.session.user
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed. Please try again."
    });
  }
});

// ---------------- CHECK LOGIN STATUS ----------------

app.get("/api/me", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }

  res.json({
    success: true,
    user: req.session.user
  });
});

// ---------------- LOGOUT API ----------------

app.post("/api/logout", (req, res) => {
  req.session.destroy(error => {
    if (error) {
      return res.status(500).json({
        success: false,
        message: "Logout failed."
      });
    }

    res.clearCookie("connect.sid");

    res.json({
      success: true,
      message: "Logged out successfully."
    });
  });
});

// ---------------- PROTECTED ROUTE EXAMPLE ----------------

app.get("/api/dashboard", (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }

  res.json({
    success: true,
    message: "Welcome to SmartCrop Dashboard!",
    user: req.session.user
  });
});


// ---------------- FARMER PROFILE API ----------------

const profileFS = require("fs");
const profilePath = require("path").join(
  __dirname, "data", "farmerProfiles.json"
);

function readFarmerProfiles() {
  if (!profileFS.existsSync(profilePath)) return {};
  return JSON.parse(
    profileFS.readFileSync(profilePath, "utf8")
  );
}

app.get("/api/profile", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }

  try {
    const user = req.session.user;
    const result = await cloudDB.query("SELECT profile FROM public.farmer_profiles WHERE user_id = $1", [String(user.id)]);
    const profiles = { [String(user.id)]: result.rows[0]?.profile || {} };

    res.json({
      success: true,
      profile: {
        ...profiles[String(user.id)],
        name: user.name,
        email: user.email,
        mobile: user.mobile
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to load profile."
    });
  }
});

app.post("/api/profile", async (req, res) => {
  if (!req.session.user) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }

  try {
    const profiles = {};
    const userId = String(req.session.user.id);

    const landSize = Number(req.body.landSize || 0);

    if (!Number.isFinite(landSize) || landSize < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid land size."
      });
    }

    profiles[userId] = {
      village: String(req.body.village || "").trim().slice(0,100),
      district: String(req.body.district || "").trim().slice(0,100),
      landSize: landSize,
      landUnit: req.body.landUnit === "gunta" ? "gunta" : "acre",
      soil: String(req.body.soil || "").slice(0,50),
      language: ["en","kn","hi"].includes(req.body.language)
        ? req.body.language : "en"
    };

    await cloudDB.query(
      "INSERT INTO public.farmer_profiles (user_id, profile) VALUES ($1, $2::jsonb) ON CONFLICT (user_id) DO UPDATE SET profile = EXCLUDED.profile, updated_at = NOW()",
      [userId, JSON.stringify(profiles[userId])]
    );

    res.json({
      success: true,
      message: "Profile saved successfully!"
    });

  } catch (error) {
    console.error("Profile error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to save profile."
    });
  }
});

// ---------------- END FARMER PROFILE API ----------------

app.get("/api/network-location", async (req, res) => {
    try {
        const response = await fetch("https://ipwho.is/", {
            signal: AbortSignal.timeout(10000)
        });

        if (!response.ok) {
            throw new Error("Location service unavailable");
        }

        const data = await response.json();

        if (!data.success || data.country_code !== "IN") {
            throw new Error("Indian location unavailable");
        }

        res.json({
            success: true,
            city: data.city,
            region: data.region,
            country: data.country,
            latitude: data.latitude,
            longitude: data.longitude
        });

    } catch (error) {
        res.status(503).json({
            success: false,
            message: "Please search your city manually."
        });
    }
});

// ---------------- CROP DATABASE ----------------
const recommendationData = require("./data/cropRecommendations.json");

const recommendationCatalogue = require("./data/crops.json");

const recommendationCatalogueById = new Map(
  recommendationCatalogue.map(item => [item.id, item])
);

function numericRain(value) {
  return (typeof value === "number" ||
    (typeof value === "string" && value.trim() !== ""))
    ? Number(value) : NaN;
}

const allRecommendationCrops = recommendationData.map(crop => {
  const info = recommendationCatalogueById.get(crop.id);
  return {
    ...crop, names: info?.names, category: info?.category,
    minRain: numericRain(crop.minRain), maxRain: numericRain(crop.maxRain)
  };
}).filter(crop =>
  crop.names?.en &&
  Array.isArray(crop.soils) &&
  Array.isArray(crop.seasons) &&
  Array.isArray(crop.water) &&
  Number.isFinite(crop.minRain) &&
  Number.isFinite(crop.maxRain) &&
  crop.minRain >= 0 &&
  crop.maxRain >= crop.minRain
);

if (allRecommendationCrops.length !== recommendationData.length) {
  console.warn("SmartCrop: skipped invalid recommendation records:",
    recommendationData.length - allRecommendationCrops.length);
}

console.log("Recommendation database loaded:", allRecommendationCrops.length);
const crops = [
  {
    id: "maize",
    names: { en: "Maize", kn: "ಮೆಕ್ಕೆಜೋಳ", hi: "मक्का" },
    soils: ["red", "black", "alluvial"],
    seasons: ["kharif", "rabi", "summer"],
    water: ["low", "medium"],
    minRain: 300,
    maxRain: 1200,
    income: 42000,
    cost: 22000
  },
  {
    id: "groundnut",
    names: { en: "Groundnut", kn: "ನೆಲಗಡಲೆ", hi: "मूंगफली" },
    soils: ["red", "sandy", "laterite"],
    seasons: ["kharif", "rabi", "summer"],
    water: ["low", "medium"],
    minRain: 300,
    maxRain: 1000,
    income: 38000,
    cost: 20000
  },
  {
    id: "ragi",
    names: { en: "Ragi", kn: "ರಾಗಿ", hi: "रागी" },
    soils: ["red", "laterite", "sandy"],
    seasons: ["kharif", "rabi", "summer"],
    water: ["low", "medium"],
    minRain: 300,
    maxRain: 1000,
    income: 35000,
    cost: 16000
  },
  {
    id: "paddy",
    names: { en: "Paddy", kn: "ಭತ್ತ", hi: "धान" },
    soils: ["clay", "alluvial"],
    seasons: ["kharif", "rabi"],
    water: ["high", "medium"],
    minRain: 500,
    maxRain: 3000,
    income: 55000,
    cost: 30000
  },
  {
    id: "greenGram",
    names: { en: "Green Gram", kn: "ಹೆಸರುಕಾಳು", hi: "मूंग" },
    soils: ["red", "sandy", "black"],
    seasons: ["kharif", "rabi", "summer"],
    water: ["low", "medium"],
    minRain: 200,
    maxRain: 800,
    income: 30000,
    cost: 14000
  },
  {
    id: "cotton",
    names: { en: "Cotton", kn: "ಹತ್ತಿ", hi: "कपास" },
    soils: ["black", "red"],
    seasons: ["kharif"],
    water: ["low", "medium"],
    minRain: 500,
    maxRain: 1200,
    income: 50000,
    cost: 28000
  }
];

const languages = ["en", "kn", "hi"];
// ---------------- 200 CROP DATABASE ----------------

const cropCatalogue = require("./data/crops.json");
// DETAILED CROP INFORMATION API

const cropDetails = require("./data/cropDetails.json");
const cropDurations = require("./data/cropDurations.json");
const karnatakaCrops = require("./data/karnatakaCrops.json");
const farmingKnowledge = require("./data/farmingKnowledge.json");
app.get("/api/crop-details/:id", (req, res) => {

  const crop = cropCatalogue.find(
    item => item.id === req.params.id
  );

  if (!crop) {
    return res.status(404).json({
      success: false,
      message: "Crop not found"
    });
  }

  const details = cropDetails[crop.id];

  res.json({
    success: true,
    crop: crop,
    available: Boolean(details),
    details: details || null
  });

});

console.log(
  "Detailed crops loaded:",
  Object.keys(cropDetails).length
);
// ---------------- CROP CATALOGUE API ----------------

app.get("/api/crops", (req, res) => {
  res.json({
    success: true,
    total: cropCatalogue.length,
    crops: cropCatalogue
  });
});

console.log("Crop catalogue loaded:", cropCatalogue.length);
// ---------------- CROP RECOMMENDATION ----------------
function getRecommendations(details, language) {
    const acres = details.landUnit === "gunta"
        ? details.landSize / 40
        : details.landSize;
    const durationChoice = details.durationChoice || "all";
    const district = details.district || "";
    const districtCropIds = new Set(Array.isArray(karnatakaCrops[district]) ? karnatakaCrops[district] : []);
    const durationIds = new Set(Array.isArray(cropDurations[durationChoice]) ? cropDurations[durationChoice] : []);
    const cropCategory = details.cropCategory || "all";
    const categoryGroups = {
        food: ["cereals", "millets", "pulses"],
        commercial: ["commercial", "plantation", "oilseeds", "spices", "flowers", "medicinal"],
        vegetables: ["vegetables"],
        fruits: ["fruits"],
        fodder: ["fodder"]
    };
    const allowedCategories = categoryGroups[cropCategory] || [];
    const suitable = [];
    const alternativeCandidates = [];
    const rain = Number(details.rainfall);

    for (const crop of allRecommendationCrops) {
        // Category and growing duration are farmer preferences, not conditions
        // we should silently relax when looking for alternatives.
        if (cropCategory !== "all" && !allowedCategories.includes(crop.category)) continue;
        if (durationChoice !== "all" && !durationIds.has(crop.id)) continue;

        const checks = {
            soil: crop.soils.includes(details.soil),
            season: crop.seasons.includes(details.season),
            water: crop.water.includes(details.water),
            rainfall: rain >= crop.minRain && rain <= crop.maxRain,
            category: true,
            duration: true
        };

        const mismatches = Object.keys(checks).filter(key => !checks[key]);
        const localPriority = districtCropIds.has(crop.id);
        const common = {
            id: crop.id,
            name: crop.names[language] || crop.names.en,
            names: crop.names,
            localPriority
        };
        const rainfallRange = { min: crop.minRain, max: crop.maxRain, unit: "mm" };

        if (mismatches.length === 0) {
            const midpoint = (crop.minRain + crop.maxRain) / 2;
            const halfRange = (crop.maxRain - crop.minRain) / 2;
            const rainMatch = halfRange > 0
                ? Math.max(0, 1 - Math.abs(rain - midpoint) / halfRange) : 1;
            // The database contains an acceptable range, not a proven optimum.
            // This is a rule-based heuristic, not an accuracy or yield forecast.
            const score = Math.round(90 + rainMatch * 10);
            const hasFinancialData = Number.isFinite(crop.income) && Number.isFinite(crop.cost)
                && crop.income >= 0 && crop.cost >= 0
                && Number.isFinite(crop.income * acres) && Number.isFinite(crop.cost * acres);
            const income = hasFinancialData ? Math.round(crop.income * acres) : null;
            const cost = hasFinancialData ? Math.round(crop.cost * acres) : null;
            suitable.push({
                ...common,
                duration: cropDetails[crop.id]?.[language]?.duration || null,
                durations: {
                    en: cropDetails[crop.id]?.en?.duration || null,
                    kn: cropDetails[crop.id]?.kn?.duration || null,
                    hi: cropDetails[crop.id]?.hi?.duration || null
                },
                score, checks, rainfallRange, income, cost,
                profit: hasFinancialData ? income - cost : null,
                hasFinancialData,
                acres: Number(acres.toFixed(4))
            });
        } else if (mismatches.length <= 2) {
            const rainGap = Math.max(0, crop.minRain - rain, rain - crop.maxRain);
            const score = (checks.soil ? 20 : 0) +
                (checks.season ? 20 : 0) +
                (checks.water ? 15 : 0) +
                (checks.rainfall ? 15 : 0) + 30;
            alternativeCandidates.push({
                ...common, score, checks, mismatches,
                rainfallRange, rainfallGapMm: rainGap, conditional: true
            });
        }
    }

    suitable.sort((a, b) =>
        Number(b.localPriority) - Number(a.localPriority) ||
        b.score - a.score ||
        a.id.localeCompare(b.id)
    );

    const alternatives = suitable.length ? [] : alternativeCandidates.sort((a, b) =>
        // Fewer failed conditions, then more matching rules. For rainfall-only
        // conflicts, a smaller gap is closer to the database range.
        a.mismatches.length - b.mismatches.length ||
        b.score - a.score ||
        a.rainfallGapMm - b.rainfallGapMm ||
        Number(b.localPriority) - Number(a.localPriority) ||
        a.id.localeCompare(b.id)
    ).slice(0, 5);

    return {
        landInAcres: Number(acres.toFixed(4)),
        bestCrop: suitable[0] || null,
        recommendations: suitable,
        alternatives
    };
}
// ---------------- SERVER HEALTH ----------------

// Health endpoint is registered before session middleware.

 // ---------------- CROP RECOMMENDATION API ----------------


// -------- FARMER HISTORY SYSTEM --------

async function saveFarmerHistory(user, type, input, output) {
    if (!user || user.id == null) return;

    try {
        await cloudDB.query(
            "INSERT INTO public.farmer_history (id,user_id,type,input,output) VALUES ($1,$2,$3,$4::jsonb,$5::jsonb)",
            [
                require("crypto").randomUUID(),
                String(user.id),
                type,
                JSON.stringify(input ?? null),
                JSON.stringify(output ?? null)
            ]
        );

        console.log("Cloud history saved:", type);
    } catch (error) {
        console.error("History error:", error.code || error.name);
    }
}

app.get("/api/history", async (req, res) => {
    if (!req.session?.user) {
        return res.status(401).json({
            success: false,
            message: "Please login first."
        });
    }

    try {
        const result = await cloudDB.query(
            'SELECT id,user_id AS "userId",type,date,input,output FROM public.farmer_history WHERE user_id = $1 ORDER BY date DESC',
            [String(req.session.user.id)]
        );

        res.set("Cache-Control", "no-store");

        res.json({
            success: true,
            history: result.rows
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to load history."
        });
    }
});

app.delete("/api/history/:id", async (req, res) => {
    if (!req.session?.user) {
        return res.status(401).json({
            success: false
        });
    }

    try {
        await cloudDB.query(
            "DELETE FROM public.farmer_history WHERE id = $1 AND user_id = $2",
            [req.params.id, String(req.session.user.id)]
        );

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Unable to delete history."
        });
    }
});

app.use((req, res, next) => {
    const types = {
        "/api/recommend": "recommendation",
        "/api/ask": "chat"
    };

    const type = types[req.path];

    if (req.method !== "POST" || !type || !req.session?.user) {
        return next();
    }

    const originalJson = res.json.bind(res);

    res.json = function(data) {
        if (res.statusCode < 400 && data?.success === true) {
            saveFarmerHistory(
                req.session.user,
                type,
                req.body,
                data
            ).then(() => originalJson(data));
            return res;
        }

        return originalJson(data);
    };

    next();
});

// -------- END FARMER HISTORY SYSTEM --------

app.post("/api/recommend", (req, res) => {

    const {
        soil,
        season,
        rainfall,
        water,
        landSize,
        landUnit,
        language
    } = req.body;

    const rain = Number(rainfall);
    const size = Number(landSize);

    if (
        !["red", "black", "clay", "sandy", "laterite", "alluvial"].includes(soil) ||
        !["kharif", "rabi", "summer"].includes(season) ||
        !["low", "medium", "high"].includes(water) ||
        !["number", "string"].includes(typeof rainfall) ||
        String(rainfall).trim() === "" ||
        !Number.isFinite(rain) ||
        rain < 0 ||
        !["number", "string"].includes(typeof landSize) ||
        String(landSize).trim() === "" ||
        !Number.isFinite(size) ||
        size <= 0 ||
        !["gunta", "acre"].includes(landUnit) ||
        (req.body.cropCategory != null &&
            !["all", "food", "commercial", "vegetables", "fruits", "fodder"].includes(req.body.cropCategory)) ||
        (req.body.durationChoice != null &&
            !["all", "short", "medium", "long"].includes(req.body.durationChoice))
    ) {
        return res.status(400).json({
            success: false,
            message: "Please enter all farm details correctly."
        });
    }

    const lang = languages.includes(language)
        ? language
        : "en";

    const result = getRecommendations({
        soil,
        season,
        rainfall: rain,
        water,
        landSize: size,
        landUnit,
        district: req.body.district || "",
        cropCategory: req.body.cropCategory || "all",
        durationChoice: ["all", "short", "medium", "long"]
            .includes(req.body.durationChoice)
            ? req.body.durationChoice
            : "all"
    }, lang);

    res.json({
        success: true,
        ...result
    });

});


app.post("/api/ask", async (req, res) => {
  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      message: "Please login first."
    });
  }
  const message = String(req.body.message || "").toLowerCase();

  const language = /[\u0C80-\u0CFF]/.test(message)
  ? "kn"
  : /[\u0900-\u097F]/.test(message)
    ? "hi"
    : languages.includes(req.body.language)
      ? req.body.language
      : "en";
    // -------- 200 CROPS SMART CHATBOT --------
    // -------- ADVANCED FARM QUESTION HANDLER --------

const farmText = message.normalize("NFC");
// -------- INSTANT FARMING KNOWLEDGE --------

const knowledgeQuestion = farmText
  .normalize("NFC")
  .toLowerCase()
  .trim();

const knowledgeMatches = farmingKnowledge
  .flatMap(item =>
    item.keywords.map(keyword => ({
      item,
      keyword: keyword.normalize("NFC").toLowerCase()
    }))
  )
  .filter(entry =>
    knowledgeQuestion.includes(entry.keyword)
  )
  .sort((a, b) =>
    b.keyword.length - a.keyword.length
  );

const matchedKnowledge = knowledgeMatches[0]?.item;

const detailedAdviceQuestion =
  /how does|how can|how do|why|prevent|control|reduce|improve|increase|treat|explain|ಹೇಗೆ|ಏಕೆ|ತಡೆಗಟ್ಟ|ನಿಯಂತ್ರಿಸ|ಹೆಚ್ಚಿಸ|ಕಡಿಮೆ ಮಾಡ|कैसे|क्यों|रोकथाम|नियंत्रण|बढ़ाएं/i.test(message);

const preferCloudAI =
  process.env.SMARTCROP_AI === "true" &&
  detailedAdviceQuestion;

if (matchedKnowledge && !preferCloudAI) {
  return res.json({
    success: true,
    answer: matchedKnowledge[language] ||
            matchedKnowledge.en
  });
}

// -------- END FARMING KNOWLEDGE --------
// -------- INSTANT FARMING KNOWLEDGE --------

const instantFarmAnswers = [
  {
    pattern: /increase crop yield|improve crop yield|ಇಳುವರಿಯನ್ನು ಹೆಚ್ಚಿಸುವುದು|ಇಳುವರಿ ಹೆಚ್ಚಿಸಲು|ಇಳುವರಿ ಹೆಚ್ಚಿಸುವುದು|उपज कैसे बढ़ाएं|उपज बढ़ाने/i,

    en: `How to increase crop yield:

1. Test your soil before planting.
2. Use good quality seeds.
3. Apply compost and suitable fertilizers.
4. Provide water at the correct time.
5. Control weeds, pests and diseases.
6. Follow crop rotation.
7. Select crops suitable for your soil and climate.`,

    kn: `ಕೃಷಿಯಲ್ಲಿ ಇಳುವರಿಯನ್ನು ಹೆಚ್ಚಿಸುವ ವಿಧಾನಗಳು:

1. ಬಿತ್ತನೆ ಮಾಡುವ ಮೊದಲು ಮಣ್ಣಿನ ಪರೀಕ್ಷೆ ಮಾಡಿಸಿ.
2. ಉತ್ತಮ ಗುಣಮಟ್ಟದ ಬೀಜಗಳನ್ನು ಬಳಸಿ.
3. ಸಾವಯವ ಗೊಬ್ಬರ ಮತ್ತು ಸೂಕ್ತ ಪೋಷಕಾಂಶಗಳನ್ನು ನೀಡಿ.
4. ಸರಿಯಾದ ಸಮಯದಲ್ಲಿ ನೀರಾವರಿ ಮಾಡಿ.
5. ಕಳೆ, ಕೀಟ ಮತ್ತು ರೋಗಗಳನ್ನು ನಿಯಂತ್ರಿಸಿ.
6. ಬೆಳೆ ಪರಿವರ್ತನೆ ಪದ್ಧತಿಯನ್ನು ಅನುಸರಿಸಿ.
7. ಮಣ್ಣು ಮತ್ತು ಹವಾಮಾನಕ್ಕೆ ಸೂಕ್ತವಾದ ಬೆಳೆಗಳನ್ನು ಆಯ್ಕೆ ಮಾಡಿ.`,

    hi: `फसल की उपज बढ़ाने के तरीके:

1. बुवाई से पहले मिट्टी की जांच कराएं।
2. अच्छी गुणवत्ता वाले बीज इस्तेमाल करें।
3. जैविक खाद और उचित उर्वरक डालें।
4. सही समय पर सिंचाई करें।
5. खरपतवार, कीट और रोगों को नियंत्रित करें।
6. फसल चक्र अपनाएं।
7. मिट्टी और जलवायु के अनुसार फसल चुनें।`
  },

  {
    pattern: /benefits of organic farming|advantages of organic farming|ಸಾವಯವ ಕೃಷಿಯ ಪ್ರಯೋಜನ|ಸಾವಯವ ಕೃಷಿಯ ಲಾಭ|जैविक खेती के फायदे|जैविक खेती के लाभ/i,

    en: `Benefits of organic farming:

1. Improves soil fertility.
2. Supports beneficial soil organisms.
3. Reduces dependence on synthetic fertilizers.
4. Improves soil water retention.
5. Supports biodiversity.
6. May reduce some input costs.`,

    kn: `ಸಾವಯವ ಕೃಷಿಯ ಪ್ರಯೋಜನಗಳು:

1. ಮಣ್ಣಿನ ಫಲವತ್ತತೆ ಹೆಚ್ಚುತ್ತದೆ.
2. ಮಣ್ಣಿನಲ್ಲಿರುವ ಉಪಕಾರಿ ಜೀವಿಗಳಿಗೆ ಸಹಾಯವಾಗುತ್ತದೆ.
3. ರಾಸಾಯನಿಕ ಗೊಬ್ಬರಗಳ ಮೇಲಿನ ಅವಲಂಬನೆ ಕಡಿಮೆಯಾಗುತ್ತದೆ.
4. ಮಣ್ಣಿನ ನೀರು ಹಿಡಿದಿಡುವ ಸಾಮರ್ಥ್ಯ ಹೆಚ್ಚುತ್ತದೆ.
5. ಜೀವವೈವಿಧ್ಯ ಸಂರಕ್ಷಣೆಗೆ ಸಹಾಯವಾಗುತ್ತದೆ.
6. ಕೆಲವು ಕೃಷಿ ವೆಚ್ಚಗಳು ಕಡಿಮೆಯಾಗಬಹುದು.`,

    hi: `जैविक खेती के फायदे:

1. मिट्टी की उर्वरता बढ़ती है।
2. लाभकारी जीवों को बढ़ावा मिलता है।
3. रासायनिक उर्वरकों पर निर्भरता घटती है।
4. मिट्टी की जल धारण क्षमता बढ़ती है।
5. जैव विविधता को बढ़ावा मिलता है।
6. कुछ कृषि खर्च कम हो सकते हैं।`
  }
];

const instantFarmMatch = instantFarmAnswers.find(
  item => item.pattern.test(farmText)
);

if (instantFarmMatch) {
  return res.json({
    success: true,
    answer: instantFarmMatch[language] || instantFarmMatch.en
  });
}

// -------- END INSTANT FARMING KNOWLEDGE --------
// -------- INSTANT DISTRICT CROP ANSWERS --------

const districtAliases = {
    "Bagalkot": ["ಬಾಗಲಕೋಟೆ", "बागलकोट"],
    "Ballari": ["ಬಳ್ಳಾರಿ", "बल्लारी", "bellary"],
    "Belagavi": ["ಬೆಳಗಾವಿ", "बेलगावी", "belgaum"],
    "Bengaluru Rural": ["ಬೆಂಗಳೂರು ಗ್ರಾಮಾಂತರ", "बेंगलुरु ग्रामीण", "bangalore rural"],
    "Bengaluru Urban": ["ಬೆಂಗಳೂರು ನಗರ", "बेंगलुरु शहरी", "bangalore urban"],
    "Bidar": ["ಬೀದರ್", "बीदर"],
    "Chamarajanagar": ["ಚಾಮರಾಜನಗರ", "चामराजनगर"],
    "Chikkaballapur": ["ಚಿಕ್ಕಬಳ್ಳಾಪುರ", "चिक्कबल्लापुर"],
    "Chikkamagaluru": ["ಚಿಕ್ಕಮಗಳೂರು", "चिक्कमगलूरु", "chikmagalur"],
    "Chitradurga": ["ಚಿತ್ರದುರ್ಗ", "चित्रदुर्ग"],
    "Dakshina Kannada": ["ದಕ್ಷಿಣ ಕನ್ನಡ", "दक्षिण कन्नड़", "mangalore", "mangaluru", "ಮಂಗಳೂರು", "मंगलूरु"],
    "Davanagere": ["ದಾವಣಗೆರೆ", "दावणगेरे", "davangere"],
    "Dharwad": ["ಧಾರವಾಡ", "धारवाड़"],
    "Gadag": ["ಗದಗ", "गदग"],
    "Hassan": ["ಹಾಸನ", "हासन"],
    "Haveri": ["ಹಾವೇರಿ", "हावेरी"],
    "Kalaburagi": ["ಕಲಬುರಗಿ", "कलबुर्गी", "gulbarga"],
    "Kodagu": ["ಕೊಡಗು", "कोडागु", "coorg"],
    "Kolar": ["ಕೋಲಾರ", "कोलार"],
    "Koppal": ["ಕೊಪ್ಪಳ", "कोप्पल"],
    "Mandya": ["ಮಂಡ್ಯ", "मांड्या"],
    "Mysuru": ["ಮೈಸೂರು", "मैसूर", "mysore"],
    "Raichur": ["ರಾಯಚೂರು", "रायचूर"],
    "Ramanagara": ["ರಾಮನಗರ", "रामनगर"],
    "Shivamogga": ["ಶಿವಮೊಗ್ಗ", "शिवमोग्गा", "shimoga"],
    "Tumakuru": ["ತುಮಕೂರು", "तुमकुरु", "tumkur"],
    "Udupi": ["ಉಡುಪಿ", "उडुपी"],
    "Uttara Kannada": ["ಉತ್ತರ ಕನ್ನಡ", "उत्तर कन्नड़"],
    "Vijayapura": ["ವಿಜಯಪುರ", "विजयपुरा", "bijapur"],
    "Vijayanagara": ["ವಿಜಯನಗರ", "विजयनगर"],
    "Yadgir": ["ಯಾದಗಿರಿ", "यादगीर"]
};

const detectedDistrict = Object.keys(karnatakaCrops)
    .sort((a, b) => b.length - a.length)
    .find(district => {
        const names = [
            district.toLowerCase(),
            ...(districtAliases[district] || [])
        ];

        return names.some(name =>
            farmText.includes(name.normalize("NFC"))
        );
    });

const districtCropQuestion =
    /what crops|which crops|major crops|main crops|crops grown|crops are grown|ಯಾವ ಬೆಳೆ|ಪ್ರಮುಖ ಬೆಳೆ|ಮುಖ್ಯ ಬೆಳೆ|कौन सी फसल|कौन-कौन सी फसल|प्रमुख फसल/i
    .test(farmText);

const specificConditions =
    /soil|water|rainfall|profit|price|fertilizer|acre|ಮಣ್ಣು|ನೀರು|ಮಳೆ|ಲಾಭ|मिट्टी|पानी|बारिश|लाभ/i
    .test(farmText);

if (
    detectedDistrict &&
    districtCropQuestion &&
    !specificConditions
) {
    const districtCropNames = karnatakaCrops[detectedDistrict]
        .map(id => {
            const crop = cropCatalogue.find(c => c.id === id);
            return crop?.names?.[language] || crop?.names?.en;
        })
        .filter(Boolean);

    const headings = {
        en: "Crops listed in SmartCrop for",
        kn: "ಸ್ಮಾರ್ಟ್‌ಕ್ರಾಪ್‌ನಲ್ಲಿ ಪಟ್ಟಿ ಮಾಡಿರುವ ಬೆಳೆಗಳು:",
        hi: "स्मार्टक्रॉप में सूचीबद्ध फसलें:"
    };

    const note = {
        en: "Crop suitability depends on local soil, season and water availability.",
        kn: "ಬೆಳೆಗಳ ಸೂಕ್ತತೆಯು ಮಣ್ಣು, ಋತು ಮತ್ತು ನೀರಿನ ಲಭ್ಯತೆಯನ್ನು ಅವಲಂಬಿಸಿದೆ.",
        hi: "फसल की उपयुक्तता मिट्टी, मौसम और पानी की उपलब्धता पर निर्भर करती है।"
    };

    if (districtCropNames.length > 0) {
        return res.json({
            success: true,
            answer:
                headings[language] + " " +
             (language === "kn"
    ? districtAliases[detectedDistrict]?.[0]
    : language === "hi"
    ? districtAliases[detectedDistrict]?.[1]
    : detectedDistrict) + "\n\n" +
                districtCropNames
                    .map((name, i) => `${i + 1}. ${name}`)
                    .join("\n") +
                "\n\n" + note[language]
        });
    }
}

// -------- END DISTRICT CROP ANSWERS --------
const farmSoils = {
  red: /red soil|ಕೆಂಪು\s*ಮಣ್ಣ|लाल\s*मिट्टी/i,
  black: /black soil|ಕಪ್ಪು\s*ಮಣ್ಣ|काली\s*मिट्टी/i,
  clay: /clay soil|ಜೇಡಿ|चिकनी\s*मिट्टी/i,
  sandy: /sandy soil|ಮರಳು\s*ಮಣ್ಣ|रेतीली\s*मिट्टी/i,
  laterite: /laterite|ಜಂಬಿಟ್ಟಿಗೆ|लेटराइट/i,
  alluvial: /alluvial|ಮೆಕ್ಕಲು|जलोढ़/i
};

const farmSeasons = {
  kharif: /kharif|ಮುಂಗಾರು|ಮಳೆಗಾಲ|खरीफ/i,
  rabi: /rabi|ಹಿಂಗಾರು|ಚಳಿಗಾಲ|रबी/i,
  summer: /summer|ಬೇಸಿಗೆ|गर्मी/i
};

const farmWater = {
  low: /low water|water.{0,35}low|ಕಡಿಮೆ\s*ನೀರ|ನೀರ.{0,40}ಕಡಿಮೆ|कम पानी|पानी.{0,25}कम/i,
  medium: /medium water|water.{0,35}medium|ಮಧ್ಯಮ\s*ನೀರ|ನೀರ.{0,40}ಮಧ್ಯಮ|मध्यम पानी/i,
  high: /high water|water.{0,35}high|ಹೆಚ್ಚು\s*ನೀರ|ನೀರ.{0,40}ಹೆಚ್ಚು|अधिक पानी/i
};

const farmRain = {
  low: /low rain|rain.{0,25}low|ಕಡಿಮೆ\s*ಮಳೆ|ಮಳೆ.{0,25}ಕಡಿಮೆ|कम बारिश|बारिश.{0,25}कम/i,
  medium: /medium rain|rain.{0,25}medium|ಮಧ್ಯಮ\s*ಮಳೆ|ಮಳೆ.{0,25}ಮಧ್ಯಮ|मध्यम बारिश/i,
  high: /heavy rain|high rain|rain.{0,25}high|ಹೆಚ್ಚಿನ\s*ಮಳೆ|ಮಳೆ.{0,25}ಹೆಚ್ಚು|भारी बारिश/i
};

const findFarmValue = (patterns) =>
  Object.keys(patterns).find(
    key => patterns[key].test(farmText)
  );

const farmLand = farmText.match(
  /(\d+(?:\.\d+)?)\s*(acres?|guntas?|ಎಕರೆ|ಗುಂಟೆ|एकड़|एकड़|गुंटा)/i
);


const newFarm = {};

const detectedSoil = findFarmValue(farmSoils);
const detectedSeason = findFarmValue(farmSeasons);
const detectedWater = findFarmValue(farmWater);
const detectedRain = findFarmValue(farmRain);
const farmIntent =
  /which crops?|what crops?|recommend|best crops?|ಯಾವ ಬೆಳೆ|ಯಾವುದು ಉತ್ತಮ|कौन सी फसल|कौनसी फसल/i
    .test(farmText) &&
  (
    detectedSoil ||
    farmLand ||
    (detectedSeason && detectedWater) ||
    /my farm|my land|ನನ್ನ ಜಮೀನು|ನನ್ನ ಹೊಲ|मेरे खेत/i
      .test(farmText)
  );

if (detectedSoil) newFarm.soil = detectedSoil;
if (detectedSeason) newFarm.season = detectedSeason;
if (detectedWater) newFarm.water = detectedWater;
if (detectedRain) newFarm.rainLevel = detectedRain;

if (farmLand && Number(farmLand[1]) > 0) {
  newFarm.landSize = Number(farmLand[1]);

  newFarm.landUnit =
    /gunta|ಗುಂಟೆ|गुंटा/i.test(farmLand[2])
      ? "gunta"
      : "acre";
}

const resetFarm =
  /reset farm|new farm|ಹೊಸ ಜಮೀನು|ಮರುಹೊಂದಿಸಿ|नई जमीन/i
    .test(farmText);

if (resetFarm) {
  delete req.session.pendingFarm;

  const resetMessages = {
    en: "Farm details cleared. Please enter your new farm details.",
    kn: "ಹಳೆಯ ಜಮೀನಿನ ವಿವರಗಳನ್ನು ತೆರವುಗೊಳಿಸಲಾಗಿದೆ. ಹೊಸ ವಿವರಗಳನ್ನು ನೀಡಿ.",
    hi: "पुरानी जानकारी हटा दी गई है। नई जमीन की जानकारी दें।"
  };

  return res.json({
    success: true,
    answer: resetMessages[language]
  });
}

const pendingFarm = req.session.pendingFarm;

const soilSuggestions = {
    red: {
        en: "Ragi, Groundnut, Maize, Red Gram, Green Gram",
        kn: "ರಾಗಿ, ಕಡಲೆಕಾಯಿ, ಮೆಕ್ಕೆಜೋಳ, ತೊಗರಿ, ಹೆಸರುಕಾಳು",
        hi: "रागी, मूंगफली, मक्का, अरहर, मूंग"
    },
    black: {
        en: "Cotton, Sorghum, Soybean, Wheat, Red Gram",
        kn: "ಹತ್ತಿ, ಜೋಳ, ಸೋಯಾಬೀನ್, ಗೋಧಿ, ತೊಗರಿ",
        hi: "कपास, ज्वार, सोयाबीन, गेहूं, अरहर"
    },
    clay: {
        en: "Paddy, Wheat, Sugarcane",
        kn: "ಭತ್ತ, ಗೋಧಿ, ಕಬ್ಬು",
        hi: "धान, गेहूं, गन्ना"
    },
    sandy: {
        en: "Groundnut, Watermelon, Pearl Millet, Carrot",
        kn: "ಕಡಲೆಕಾಯಿ, ಕಲ್ಲಂಗಡಿ, ಸಜ್ಜೆ, ಕ್ಯಾರೆಟ್",
        hi: "मूंगफली, तरबूज, बाजरा, गाजर"
    },
    laterite: {
        en: "Cashew, Coconut, Tapioca, Pineapple",
        kn: "ಗೇರುಬೀಜ, ತೆಂಗು, ಮರಗೆಣಸು, ಅನಾನಸ್",
        hi: "काजू, नारियल, कसावा, अनानास"
    },
    alluvial: {
        en: "Paddy, Wheat, Maize, Sugarcane, Mustard",
        kn: "ಭತ್ತ, ಗೋಧಿ, ಮೆಕ್ಕೆಜೋಳ, ಕಬ್ಬು, ಸಾಸಿವೆ",
        hi: "धान, गेहूं, मक्का, गन्ना, सरसों"
    }
};

const wantsProfit =
    /profit|income|investment|cost|ಲಾಭ|ಆದಾಯ|ವೆಚ್ಚ|लाभ|कमाई|लागत/i
    .test(farmText);

if (
    farmIntent &&
    detectedSoil &&
    !detectedSeason &&
    !detectedWater &&
    !detectedRain &&
    !farmLand &&
    !wantsProfit &&
    soilSuggestions[detectedSoil]
) {
    const heading = {
        en: "Potentially suitable crops:",
        kn: "ಸೂಕ್ತವಾಗಬಹುದಾದ ಬೆಳೆಗಳು:",
        hi: "संभावित उपयुक्त फसलें:"
    };

    const advice = {
        en: "Actual suitability depends on soil properties, season, rainfall and water availability.",
        kn: "ಬೆಳೆಗಳ ಸೂಕ್ತತೆಯು ಮಣ್ಣಿನ ಗುಣಲಕ್ಷಣಗಳು, ಋತು, ಮಳೆ ಮತ್ತು ನೀರಿನ ಲಭ್ಯತೆಯನ್ನು ಅವಲಂಬಿಸಿದೆ.",
        hi: "फसल की उपयुक्तता मिट्टी के गुणों, मौसम, बारिश और पानी की उपलब्धता पर निर्भर करती है।"
    };

    return res.json({
        success: true,
        answer:
            (heading[language] || heading.en) +
            "\n\n" +
            (soilSuggestions[detectedSoil][language] ||
             soilSuggestions[detectedSoil].en)
                .split(", ")
                .map((crop, i) => `${i + 1}. ${crop}`)
                .join("\n") +
            "\n\n" +
            (advice[language] || advice.en)
    });
}


if (
  farmIntent ||
  (detectedSoil && farmLand) ||
  (pendingFarm && Object.keys(newFarm).length > 0)
) {

  const farm = {
    ...(pendingFarm || {}),
    ...newFarm
  };

  req.session.pendingFarm = farm;

  const farmLabels = {
    en: {
      title: "Your farm details",
      soil: "Soil type",
      season: "Growing season",
      water: "Water availability",
      rainLevel: "Rainfall",
      landSize: "Land size",
      ask: "Please provide the missing details:",
      best: "Highest estimated profit among suitable crops",
      cost: "Estimated investment",
      income: "Estimated income",
      profit: "Estimated profit",
      comparison: "Crop comparison",
      noCrops: "No suitable crops found for these conditions.",
      note: "Financial values are sample estimates, not guaranteed returns.",
      acre: "Acres",
      gunta: "Gunta"
    },

    kn: {
      title: "ನಿಮ್ಮ ಜಮೀನಿನ ವಿವರಗಳು",
      soil: "ಮಣ್ಣಿನ ವಿಧ",
      season: "ಬೆಳೆಯುವ ಋತು (ಮುಂಗಾರು, ಹಿಂಗಾರು ಅಥವಾ ಬೇಸಿಗೆ)",
      water: "ನೀರಿನ ಲಭ್ಯತೆ",
      rainLevel: "ಮಳೆ",
      landSize: "ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ",
      ask: "ದಯವಿಟ್ಟು ಉಳಿದ ವಿವರಗಳನ್ನು ನೀಡಿ:",
      best: "ಸೂಕ್ತ ಬೆಳೆಗಳಲ್ಲಿ ಹೆಚ್ಚು ಅಂದಾಜು ಲಾಭ ನೀಡುವ ಬೆಳೆ",
      cost: "ಅಂದಾಜು ವೆಚ್ಚ",
      income: "ಅಂದಾಜು ಆದಾಯ",
      profit: "ಅಂದಾಜು ಲಾಭ",
      comparison: "ಬೆಳೆಗಳ ಹೋಲಿಕೆ",
      noCrops: "ಈ ಪರಿಸ್ಥಿತಿಗೆ ಸೂಕ್ತ ಬೆಳೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
      note: "ಇವು ಮಾದರಿ ಅಂದಾಜುಗಳು. ನಿಜವಾದ ಲಾಭ ಬದಲಾಗಬಹುದು.",
      acre: "ಎಕರೆ",
      gunta: "ಗುಂಟೆ"
    },

    hi: {
      title: "आपकी जमीन की जानकारी",
      soil: "मिट्टी का प्रकार",
      season: "खेती का मौसम (खरीफ, रबी या गर्मी)",
      water: "पानी की उपलब्धता",
      rainLevel: "वर्षा",
      landSize: "जमीन का आकार",
      ask: "कृपया बाकी जानकारी दें:",
      best: "उपयुक्त फसलों में सबसे अधिक अनुमानित लाभ वाली फसल",
      cost: "अनुमानित लागत",
      income: "अनुमानित आय",
      profit: "अनुमानित लाभ",
      comparison: "फसलों की तुलना",
      noCrops: "इन परिस्थितियों में उपयुक्त फसल नहीं मिली।",
      note: "ये उदाहरण आधारित अनुमान हैं। वास्तविक लाभ बदल सकता है।",
      acre: "एकड़",
      gunta: "गुंटा"
    }
  };

  const fl = farmLabels[language];

  const valueNames = {
    en: {
      red: "Red soil",
      black: "Black soil",
      clay: "Clay soil",
      sandy: "Sandy soil",
      laterite: "Laterite soil",
      alluvial: "Alluvial soil",
      kharif: "Kharif",
      rabi: "Rabi",
      summer: "Summer",
      low: "Low",
      medium: "Medium",
      high: "High"
    },

    kn: {
      red: "ಕೆಂಪು ಮಣ್ಣು",
      black: "ಕಪ್ಪು ಮಣ್ಣು",
      clay: "ಜೇಡಿಮಣ್ಣು",
      sandy: "ಮರಳು ಮಣ್ಣು",
      laterite: "ಜಂಬಿಟ್ಟಿಗೆ ಮಣ್ಣು",
      alluvial: "ಮೆಕ್ಕಲು ಮಣ್ಣು",
      kharif: "ಮುಂಗಾರು",
      rabi: "ಹಿಂಗಾರು",
      summer: "ಬೇಸಿಗೆ",
      low: "ಕಡಿಮೆ",
      medium: "ಮಧ್ಯಮ",
      high: "ಹೆಚ್ಚು"
    },

    hi: {
      red: "लाल मिट्टी",
      black: "काली मिट्टी",
      clay: "चिकनी मिट्टी",
      sandy: "रेतीली मिट्टी",
      laterite: "लेटराइट मिट्टी",
      alluvial: "जलोढ़ मिट्टी",
      kharif: "खरीफ",
      rabi: "रबी",
      summer: "गर्मी",
      low: "कम",
      medium: "मध्यम",
      high: "अधिक"
    }
  };

  const vn = valueNames[language];

  const required = [
    "soil",
    "season",
    "water",
    "rainLevel",
    "landSize"
  ];

  const missing = required.filter(
    key => !farm[key]
  );

  const summary = required
    .filter(key => farm[key])
    .map(key => {
      const value = key === "landSize"
        ? farm.landSize + " " + fl[farm.landUnit]
        : vn[farm[key]];

      return fl[key] + ": " + value;
    }).join("\n");

  if (missing.length > 0) {

    return res.json({
      success: true,
      answer:
        fl.title + "\n\n" +
        summary + "\n\n" +
        fl.ask + "\n" +
        missing.map(key => fl[key]).join("\n")
    });
  }

  const rainfallValues = {
    low: 400,
    medium: 800,
    high: 1400
  };

  const result = getRecommendations({
    soil: farm.soil,
    season: farm.season,
    water: farm.water,
    rainfall: rainfallValues[farm.rainLevel],
    landSize: farm.landSize,
    landUnit: farm.landUnit
  }, language);

  delete req.session.pendingFarm;

  if (!result.bestCrop) {
    return res.json({
      success: true,
      answer: fl.noCrops
    });
  }

  const best = result.bestCrop;
const unavailableMoney = {
  en: "Data not available",
  kn: "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ",
  hi: "जानकारी उपलब्ध नहीं है"
};

const money = value =>
  Number.isFinite(value)
    ? "₹" + value.toLocaleString("en-IN")
    : unavailableMoney[language];

const comparison = result.recommendations
    .slice(0, 3)
    .map((crop, index) =>
      (index + 1) + ". " + crop.name + "\n" +
      ({
        en: "Suitability score",
        kn: "ಸೂಕ್ತತೆಯ ಅಂಕ",
        hi: "उपयुक्तता स्कोर"
      }[language]) + ": " + crop.score + "%\n" +
      fl.cost + ": " + money(crop.cost) + "\n" +
      ({
    en: "Growing duration",
    kn: "ಬೆಳೆ ಬೆಳೆಯುವ ಅವಧಿ",
    hi: "फसल उगाने की अवधि"
}[language]) + ": " +
(crop.duration || unavailableMoney[language]) + "\n" +
      fl.income + ": " + money(crop.income) + "\n" +
      fl.profit + ": " + money(crop.profit)
    ).join("\n\n");
  const farmAnswer =
    fl.title + "\n\n" +
    summary + "\n\n" +
    ({
  en: "Highest suitability crop",
  kn: "ಅತ್ಯಂತ ಸೂಕ್ತವಾದ ಬೆಳೆ",
  hi: "सबसे उपयुक्त फसल"
}[language]) + ": " + best.name + "\n\n" +
({
  en: "Suitability score",
  kn: "ಸೂಕ್ತತೆಯ ಅಂಕ",
  hi: "उपयुक्तता स्कोर"
}[language]) + ": " + best.score + "%\n\n" +
    fl.cost + ": " + money(best.cost) + "\n" +
    ({
    en: "Growing duration",
    kn: "ಬೆಳೆ ಬೆಳೆಯುವ ಅವಧಿ",
    hi: "फसल उगाने की अवधि"
}[language]) + ": " +
(best.duration || unavailableMoney[language]) + "\n" +
    fl.income + ": " + money(best.income) + "\n" +
    fl.profit + ": " + money(best.profit) + "\n\n" +
    fl.comparison + "\n\n" +
    comparison + "\n\n" +
    fl.note;

  return res.json({
    success: true,
    answer: farmAnswer
  });
}

// -------- END ADVANCED FARM QUESTION HANDLER --------

const cropQuestion = message.normalize("NFC");

const cropAliases = {
  paddy: ["rice", "paddy", "ಭತ್ತ", "ಅಕ್ಕಿ", "धान", "चावल"],
  maize: ["maize", "corn", "ಮೆಕ್ಕೆಜೋಳ", "मक्का"],
  arecanut: ["areca nut", "arecanut", "ಅಡಿಕೆ", "सुपारी"],
  coconut: ["coconut", "ತೆಂಗು", "ತೆಂಗಿನಕಾಯಿ", "नारियल"],
  groundnut: ["groundnut", "peanut", "ಕಡಲೆಕಾಯಿ", "मूंगफली"],
  ragi: ["ragi", "finger millet", "ರಾಗಿ", "रागी"],
  mango: ["mango", "ಮಾವು", "ಮಾವಿನ", "आम"],
  banana: ["banana", "ಬಾಳೆ", "केला"],
  wheat: ["wheat", "ಗೋಧಿ", "गेहूं", "गेहूँ"]
};

const cropMatches = cropCatalogue.flatMap(crop => {

  const names = [
    ...Object.values(crop.names),
    ...(cropAliases[crop.id] || [])
  ];

  return names
    .filter(name => typeof name === "string")
    .map(name => ({
      crop,
      name: name.toLowerCase().normalize("NFC").trim()
    }));

}).filter(item => item.name.length > 0)
  .sort((a, b) => b.name.length - a.name.length);

const matchedCrop = cropMatches.find(item => {

  if (/^[a-z0-9 -]+$/i.test(item.name)) {
    const safeName = item.name.replace(
      /[.*+?^${}()|[\]\\]/g, "\\$&"
    );

    return new RegExp(
      "\\b" + safeName + "s?\\b", "i"
    ).test(cropQuestion);
  }

  return cropQuestion.includes(item.name);

})?.crop;

const cropTopics = [
  {
    key: "soil",
    pattern: /soil|ಮಣ್ಣು|ಮಣ್ಣ|ಮಣ್ಣಿನ|मिट्टी|भूमि/i
  },
  {
    key: "season",
    pattern: /season|kharif|rabi|ಋತು|ಕಾಲ|ಮುಂಗಾರು|ಹಿಂಗಾರು|मौसम|खरीफ|रबी/i
  },
  {
    key: "temperature",
    pattern: /temperature|climate|ತಾಪಮಾನ|ಹವಾಮಾನ|तापमान|जलवायु/i
  },
  {
    key: "water",
    pattern: /water|irrigation|ನೀರು|ನೀರ|ನೀರಾವರಿ|पानी|सिंचाई/i
  },
  {
    key: "duration",
    pattern: /duration|how long|days|months|years|ದಿನ|ತಿಂಗಳು|ವರ್ಷ|ಅವಧಿ|दिन|महीने|समय|साल/i
  },
  {
    key: "planting",
    pattern: /planting|how to grow|cultivation|sowing|ಬಿತ್ತನೆ|ನಾಟಿ|ಬೆಳೆಯುವುದು|ಬೆಳೆಯಲು|ಕೃಷಿ|खेती|बुवाई|रोपण|उगाएं/i
  },
  {
    key: "fertilizer",
    pattern: /fertilizer|fertiliser|manure|npk|ಗೊಬ್ಬರ|ಪೋಷಕಾಂಶ|खाद|उर्वरक/i
  },
  {
    key: "pests",
    pattern: /pest|insect|ಕೀಟ|ಹುಳು|कीट|कीड़ा/i
  },
  {
    key: "diseases",
    pattern: /disease|infection|ರೋಗ|ಕೊಳೆ|बीमारी|रोग/i
  },
  {
    key: "harvesting",
    pattern: /harvest|ಕೊಯ್ಲು|ಕೊಯ್ಯ|कटाई|तुड़ाई/i
  },
  {
    key: "scientificName",
    pattern: /scientific name|ವೈಜ್ಞಾನಿಕ ಹೆಸರು|वैज्ञानिक नाम/i
  }
];

const cropLabels = {
  en: {
    soil: "Suitable soil",
    season: "Growing season",
    temperature: "Temperature",
    water: "Water requirement",
    duration: "Crop duration",
    planting: "Planting method",
    fertilizer: "Fertilizer",
    pests: "Common pests",
    diseases: "Common diseases",
    harvesting: "Harvesting",
    scientificName: "Scientific name",
    note: "General guidance. Consult a local agricultural expert.",
    unavailable: "This information is not yet available in our crop database."
  },

  kn: {
    soil: "ಸೂಕ್ತ ಮಣ್ಣು",
    season: "ಬೆಳೆಯುವ ಕಾಲ",
    temperature: "ತಾಪಮಾನ",
    water: "ನೀರಿನ ಅಗತ್ಯ",
    duration: "ಬೆಳೆ ಅವಧಿ",
    planting: "ನಾಟಿ ವಿಧಾನ",
    fertilizer: "ಗೊಬ್ಬರ",
    pests: "ಸಾಮಾನ್ಯ ಕೀಟಗಳು",
    diseases: "ಸಾಮಾನ್ಯ ರೋಗಗಳು",
    harvesting: "ಕೊಯ್ಲು",
    scientificName: "ವೈಜ್ಞಾನಿಕ ಹೆಸರು",
    note: "ಇದು ಸಾಮಾನ್ಯ ಮಾಹಿತಿ. ಸ್ಥಳೀಯ ಕೃಷಿ ತಜ್ಞರ ಸಲಹೆ ಪಡೆಯಿರಿ.",
    unavailable: "ಈ ಮಾಹಿತಿ ಇನ್ನೂ ನಮ್ಮ ಬೆಳೆ ಡೇಟಾಬೇಸ್‌ನಲ್ಲಿ ಲಭ್ಯವಿಲ್ಲ."
  },

  hi: {
    soil: "उपयुक्त मिट्टी",
    season: "खेती का मौसम",
    temperature: "तापमान",
    water: "पानी की आवश्यकता",
    duration: "फसल की अवधि",
    planting: "बुवाई का तरीका",
    fertilizer: "उर्वरक",
    pests: "सामान्य कीट",
    diseases: "सामान्य रोग",
    harvesting: "कटाई",
    scientificName: "वैज्ञानिक नाम",
    note: "सामान्य जानकारी। स्थानीय कृषि विशेषज्ञ से सलाह लें।",
    unavailable: "यह जानकारी अभी हमारे फसल डेटाबेस में उपलब्ध नहीं है।"
  }
};

const recommendationQuestion =
  /which crop|what crop|recommend crops?|ಯಾವ ಬೆಳೆ|कौन सी फसल|कौनसी फसल/i
    .test(cropQuestion);

const financialQuestion =
  /profit|income|investment|cost|price|yield|loss|expense|budget|earn|ಲಾಭ|ನಷ್ಟ|ಆದಾಯ|ವೆಚ್ಚ|ಬೆಲೆ|ಇಳುವರಿ|ಖರ್ಚು|ಖರ್ಚಾ|ಹೂಡಿಕೆ|ಗಳಿಕೆ|ಲಾಭಾಂಶ|लाभ|मुनाफा|नुकसान|आमदनी|लागत|कीमत|उपज|खर्च|कमाई/i
    .test(cropQuestion);
if (
  matchedCrop &&
  cropDetails[matchedCrop.id] &&
  !recommendationQuestion && !preferCloudAI
) {

  const record = cropDetails[matchedCrop.id];

  const information =
    record[language] || record.en;

  const labels =
    cropLabels[language] || cropLabels.en;

  const cropName =
    matchedCrop.names[language] ||
    matchedCrop.names.en;

  if (financialQuestion && !preferCloudAI) {

  const finance = allRecommendationCrops.find(
    crop => crop.id === matchedCrop.id
  );

  if (
    !finance ||
    !Number.isFinite(finance.cost) ||
    !Number.isFinite(finance.income)
  ) {
    return res.json({
      success: true,
      answer: cropName + ": " + labels.unavailable
    });
  }

  const acres = farmLand
    ? Number(farmLand[1]) /
      (/gunta|ಗುಂಟೆ|गुंटा/i.test(farmLand[2]) ? 40 : 1)
    : 1;

  const cost = Math.round(finance.cost * acres);
  const income = Math.round(finance.income * acres);
  const profit = income - cost;

  const money = value =>
    "₹" + value.toLocaleString("en-IN");

  const financeLabels = {
    en: {
      land: "Land size (acres)",
      cost: "Estimated investment",
      income: "Estimated income",
      profit: "Estimated profit",
      note: "Sample financial estimates. Actual returns may vary. Live market prices and yield data are not available."
    },
    kn: {
      land: "ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ (ಎಕರೆ)",
      cost: "ಅಂದಾಜು ವೆಚ್ಚ",
      income: "ಅಂದಾಜು ಆದಾಯ",
      profit: "ಅಂದಾಜು ಲಾಭ",
      note: "ಇವು ಮಾದರಿ ಅಂದಾಜುಗಳು. ನಿಜವಾದ ಲಾಭ ಬದಲಾಗಬಹುದು. ಪ್ರಸ್ತುತ ಮಾರುಕಟ್ಟೆ ಬೆಲೆ ಮತ್ತು ಇಳುವರಿ ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ."
    },
    hi: {
      land: "जमीन का आकार (एकड़)",
      cost: "अनुमानित लागत",
      income: "अनुमानित आय",
      profit: "अनुमानित लाभ",
      note: "ये नमूना अनुमान हैं। वास्तविक लाभ बदल सकता है। वर्तमान बाजार मूल्य और उपज की जानकारी उपलब्ध नहीं है।"
    }
  }[language];

  return res.json({
    success: true,
    answer:
      "🌱 " + cropName + "\n\n" +
      financeLabels.land + ": " + acres + "\n\n" +
      financeLabels.cost + ": " + money(cost) + "\n" +
      financeLabels.income + ": " + money(income) + "\n" +
      financeLabels.profit + ": " + money(profit) + "\n\n" +
      financeLabels.note
  });
}
  const selectedTopics = cropTopics.filter(
    topic => topic.pattern.test(cropQuestion)
  );



const fullDetailsQuestion =
    /full details|all information|complete information|tell me about|everything about|how to grow|how to cultivate|cultivation guide|what is needed to grow|what is required to grow|ಸಂಪೂರ್ಣ ಮಾಹಿತಿ|ಎಲ್ಲಾ ಮಾಹಿತಿ|ಪೂರ್ಣ ಮಾಹಿತಿ|ಬೆಳೆಯುವುದು ಹೇಗೆ|ಹೇಗೆ ಬೆಳೆಯುವುದು|ಬೆಳೆಯುವ ವಿಧಾನ|ಬೆಳೆಯಲು ಏನು ಬೇಕು|ಬೆಳೆಯಲು ಏನೇನು ಬೇಕು|ಬೆಳೆಯಲು ಏನು ಮಾಡಬೇಕು|ಕೃಷಿ ವಿಧಾನ|ಬೆಳೆಸುವುದು ಹೇಗೆ|ಪೂರ್ತಿ ಮಾಹಿತಿ|पूरी जानकारी|संपूर्ण जानकारी|कैसे उगाएं|कैसे उगाएँ|खेती कैसे करें|उगाने का तरीका|उगाने के लिए क्या चाहिए/i
    .test(cropQuestion);


const selectedKeys = fullDetailsQuestion
  ? [
      "scientificName",
      "soil",
      "season",
      "temperature",
      "water",
      "duration",
      "planting",
      "fertilizer",
      "pests",
      "diseases",
      "harvesting"
    ]
  : selectedTopics.length
    ? selectedTopics.map(topic => topic.key)
    : ["soil", "season", "water", "duration", "planting"];
  const answerParts = selectedKeys.map(key => {

    const value = key === "scientificName"
      ? record.scientificName
      : information[key];

    return value
      ? labels[key] + ": " + value
      : labels[key] + ": " + labels.unavailable;

  });

  const answer =
    cropName + "\n\n" +
    answerParts.join("\n\n") +
    "\n\n" + labels.note;

  return res.json({
    success: true,
    answer: answer
  });
}

// -------- END 200 CROPS SMART CHATBOT --------
    // SMARTCROP IMPROVED SOIL ASSISTANT

const soilAnswers = [
  {
    pattern: /red soil|ಕೆಂಪು\s*ಮಣ್ಣ|लाल\s*मिट्टी/i,
    en: "Red soil is suitable for crops such as ragi, groundnut and maize, depending on rainfall.",
    kn: "ಕೆಂಪು ಮಣ್ಣಿನಲ್ಲಿ ರಾಗಿ, ನೆಲಗಡಲೆ ಮತ್ತು ಮೆಕ್ಕೆಜೋಳ ಬೆಳೆಯಬಹುದು. ಮಳೆ ಮತ್ತು ನೀರಿನ ಲಭ್ಯತೆಯನ್ನು ಪರಿಗಣಿಸಿ.",
    hi: "लाल मिट्टी में रागी, मूंगफली और मक्का उगा सकते हैं।"
  },
  {
    pattern: /black soil|ಕಪ್ಪು\s*ಮಣ್ಣ|काली\s*मिट्टी/i,
    en: "Black soil can support cotton, sorghum and pulses.",
    kn: "ಕಪ್ಪು ಮಣ್ಣಿನಲ್ಲಿ ಹತ್ತಿ, ಜೋಳ ಮತ್ತು ಬೇಳೆಕಾಳುಗಳನ್ನು ಬೆಳೆಯಬಹುದು.",
    hi: "काली मिट्टी में कपास, ज्वार और दालें उगा सकते हैं।"
  },
  {
    pattern: /clay soil|ಜೇಡಿ|ಜೇಡಿಮಣ್ಣ|चिकनी\s*मिट्टी/i,
    en: "Clay soil retains water. Paddy can be suitable when sufficient water is available.",
    kn: "ಜೇಡಿಮಣ್ಣು ನೀರನ್ನು ಹೆಚ್ಚು ಹಿಡಿದಿಟ್ಟುಕೊಳ್ಳುತ್ತದೆ. ಸಾಕಷ್ಟು ನೀರು ಲಭ್ಯವಿದ್ದರೆ ಭತ್ತ ಬೆಳೆಯಬಹುದು.",
    hi: "चिकनी मिट्टी पानी रोककर रखती है। पर्याप्त पानी होने पर धान उगा सकते हैं।"
  },
  {
    pattern: /sandy soil|ಮರಳು\s*ಮಣ್ಣ|रेतीली\s*मिट्टी/i,
    en: "Sandy soil can support groundnut, watermelon and green gram with suitable irrigation.",
    kn: "ಮರಳು ಮಣ್ಣಿನಲ್ಲಿ ಸೂಕ್ತ ನೀರಾವರಿಯೊಂದಿಗೆ ನೆಲಗಡಲೆ, ಕಲ್ಲಂಗಡಿ ಮತ್ತು ಹೆಸರುಕಾಳು ಬೆಳೆಯಬಹುದು.",
    hi: "रेतीली मिट्टी में उचित सिंचाई के साथ मूंगफली, तरबूज और मूंग उगा सकते हैं।"
  },
  {
    pattern: /laterite|ಲ್ಯಾಟರೈಟ್|ಜಂಬಿಟ್ಟಿಗೆ|लेटराइट/i,
    en: "Laterite soil can support cashew and suitable varieties of ragi with proper soil management.",
    kn: "ಜಂಬಿಟ್ಟಿಗೆ ಮಣ್ಣಿನಲ್ಲಿ ಸೂಕ್ತ ಮಣ್ಣಿನ ನಿರ್ವಹಣೆಯೊಂದಿಗೆ ಗೋಡಂಬಿ ಮತ್ತು ರಾಗಿ ಬೆಳೆಯಬಹುದು.",
    hi: "लेटराइट मिट्टी में उचित प्रबंधन के साथ काजू और रागी उगा सकते हैं।"
  },
  {
    pattern: /alluvial|ಮೆಕ್ಕಲು|जलोढ़/i,
    en: "Alluvial soil can support paddy, maize and vegetables depending on season and irrigation.",
    kn: "ಮೆಕ್ಕಲು ಮಣ್ಣಿನಲ್ಲಿ ಹಂಗಾಮು ಮತ್ತು ನೀರಾವರಿಗೆ ಅನುಗುಣವಾಗಿ ಭತ್ತ, ಮೆಕ್ಕೆಜೋಳ ಮತ್ತು ತರಕಾರಿಗಳನ್ನು ಬೆಳೆಯಬಹುದು.",
    hi: "जलोढ़ मिट्टी में मौसम और सिंचाई के अनुसार धान, मक्का और सब्जियां उगा सकते हैं।"
  }
];

const matchedSoils = soilAnswers.filter(
  item => item.pattern.test(message.normalize("NFC"))
);

const otherTopic =
  /profit|cost|fertilizer|pest|ಲಾಭ|ನಷ್ಟ|ಖರ್ಚು|ಗೊಬ್ಬರ|ಕೀಟ|मुनाफा|खाद|कीट/i.test(message);

if (matchedSoils.length === 1 && !otherTopic) {
  return res.json({
    success: true,
    answer: matchedSoils[0][language]
  });
}

  const answers = {
    en: {
      greeting: "Hello! I am your SmartCrop farming assistant. Ask me about crops, soil, water, fertilizer or farming.",
      soil: "Red soil can support crops such as groundnut and ragi. Choose crops according to rainfall and water availability.",
      water: "Use water-saving methods such as drip irrigation and mulching.",
      fertilizer: "Use soil-test results to choose the correct fertilizer.",
      pest: "Identify the pest first and ask a local agricultural expert about suitable treatment.",
      weather: "Check your local weather forecast before irrigation, spraying or harvesting.",
      askDetails: "Please tell me your soil type, season, rainfall, water availability and land size.",
      noCrops: "No suitable crops were found. Please check your farm details or consult an agricultural expert.",
      result: (best, list, acres) =>
        `For ${acres} acre(s), the highest estimated profit crop is ${best.name}.\nEstimated investment: ₹${best.cost.toLocaleString("en-IN")}.\nEstimated income: ₹${best.income.toLocaleString("en-IN")}.\nEstimated profit: ₹${best.profit.toLocaleString("en-IN")}.\n\nCrop comparison:\n${list}`
    },
    kn: {
      greeting: "ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ SmartCrop ಕೃಷಿ ಸಹಾಯಕ.",
      soil: "ಕೆಂಪು ಮಣ್ಣಿನಲ್ಲಿ ನೆಲಗಡಲೆ ಮತ್ತು ರಾಗಿ ಮುಂತಾದ ಬೆಳೆಗಳನ್ನು ಬೆಳೆಯಬಹುದು.",
      water: "ಹನಿ ನೀರಾವರಿ ಮತ್ತು ಮಲ್ಚಿಂಗ್ ವಿಧಾನಗಳನ್ನು ಬಳಸಿ ನೀರನ್ನು ಉಳಿಸಬಹುದು.",
      fertilizer: "ಮಣ್ಣಿನ ಪರೀಕ್ಷೆಯ ಆಧಾರದ ಮೇಲೆ ಸರಿಯಾದ ಗೊಬ್ಬರವನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
      pest: "ಕೀಟವನ್ನು ಗುರುತಿಸಿ ಸ್ಥಳೀಯ ಕೃಷಿ ಅಧಿಕಾರಿಗಳ ಸಲಹೆ ಪಡೆಯಿರಿ.",
      weather: "ನೀರಾವರಿ ಮತ್ತು ಕೊಯ್ಲಿಗೆ ಮೊದಲು ಹವಾಮಾನ ಮುನ್ಸೂಚನೆ ಪರಿಶೀಲಿಸಿ.",
      askDetails: "ದಯವಿಟ್ಟು ಮಣ್ಣಿನ ವಿಧ, ಋತು, ಮಳೆ, ನೀರಿನ ಲಭ್ಯತೆ ಮತ್ತು ಜಮೀನಿನ ವಿಸ್ತೀರ್ಣ ತಿಳಿಸಿ.",
      noCrops: "ಈ ವಿವರಗಳಿಗೆ ಸೂಕ್ತ ಬೆಳೆಗಳು ಕಂಡುಬಂದಿಲ್ಲ.",
      result: (best, list, acres) =>
        `${acres} ಎಕರೆಗೆ ಹೆಚ್ಚು ಅಂದಾಜು ಲಾಭ ನೀಡುವ ಬೆಳೆ: ${best.name}.\nಅಂದಾಜು ಹೂಡಿಕೆ: ₹${best.cost}.\nಅಂದಾಜು ಆದಾಯ: ₹${best.income}.\nಅಂದಾಜು ಲಾಭ: ₹${best.profit}.\n\nಬೆಳೆಗಳ ಹೋಲಿಕೆ:\n${list}`
    },
    hi: {
      greeting: "नमस्ते! मैं आपका SmartCrop कृषि सहायक हूँ।",
      soil: "लाल मिट्टी में मूंगफली और रागी जैसी फसलें उगाई जा सकती हैं।",
      water: "ड्रिप सिंचाई और मल्चिंग से पानी बचाया जा सकता है।",
      fertilizer: "मिट्टी की जाँच के आधार पर सही खाद चुनें।",
      pest: "कीट की पहचान करके स्थानीय कृषि अधिकारी से सलाह लें।",
      weather: "सिंचाई और कटाई से पहले स्थानीय मौसम पूर्वानुमान देखें।",
      askDetails: "मिट्टी, मौसम, वर्षा, पानी और जमीन का आकार बताएं।",
      noCrops: "इन जानकारियों के लिए उपयुक्त फसल नहीं मिली।",
      result: (best, list, acres) =>
        `${acres} एकड़ के लिए सबसे अधिक अनुमानित लाभ वाली फसल ${best.name} है।\nअनुमानित लागत: ₹${best.cost}.\nअनुमानित आय: ₹${best.income}.\nअनुमानित लाभ: ₹${best.profit}.\n\nफसल तुलना:\n${list}`
    }
  };

  const a = answers[language];

  let soil = null;

  if (/red soil|ಕೆಂಪು ಮಣ್ಣು|ಕೆಂಪುಮಣ್ಣು|लाल मिट्टी/.test(message)) soil = "red";
  else if (/black soil|ಕಪ್ಪು ಮಣ್ಣು|काली मिट्टी/.test(message)) soil = "black";
  else if (/clay soil|ಜೇಡಿ ಮಣ್ಣು|चिकनी मिट्टी/.test(message)) soil = "clay";
  else if (/sandy soil|ಮರಳು ಮಣ್ಣು|रेतीली मिट्टी/.test(message)) soil = "sandy";
  else if (/laterite soil|ಕೆಂಪು ಜಂಬಿಟ್ಟಿಗೆ|लेटराइट मिट्टी/.test(message)) soil = "laterite";
  else if (/alluvial soil|ಮೆಕ್ಕಲು ಮಣ್ಣು|जलोढ़ मिट्टी/.test(message)) soil = "alluvial";

  let season = null;

  if (/kharif|ಖರೀಫ್|ಮುಂಗಾರು|ಮಳೆಗಾಲ|खरीफ/.test(message)) season = "kharif";
  else if (/rabi|ರಬಿ|ಚಳಿಗಾಲ|रबी/.test(message)) season = "rabi";
  else if (/summer|ಬೇಸಿಗೆ|गर्मी|ग्रीष्म/.test(message)) season = "summer";

  let water = null;

  if (/low water|ಕಡಿಮೆ ನೀರು|ಕಡಿಮೆ ನೀರಿನ|कम पानी/.test(message)) water = "low";
  else if (/medium water|ಮಧ್ಯಮ ನೀರು|ಮಧ್ಯಮ ನೀರಿನ|ಸಾಧಾರಣ ನೀರು|मध्यम पानी/.test(message)) water = "medium";
  else if (/high water|ಹೆಚ್ಚು ನೀರು|ಹೆಚ್ಚಿನ ನೀರಿನ|ज्यादा पानी|अधिक पानी/.test(message)) water = "high";

  let rainfall = null;

  if (/heavy rain|ಹೆಚ್ಚಿನ ಮಳೆ|ಭಾರಿ ಮಳೆ|भारी बारिश/.test(message)) rainfall = 1400;
  else if (/medium rain|ಮಧ್ಯಮ ಮಳೆ|ಸಾಧಾರಣ ಮಳೆ|मध्यम बारिश/.test(message)) rainfall = 800;
  else if (/low rain|ಕಡಿಮೆ ಮಳೆ|ಅಲ್ಪ ಮಳೆ|कम बारिश/.test(message)) rainfall = 400;

  const landMatch = message.match(
    /(\d+(?:\.\d+)?)\s*(acres?|acre|ಎಕರೆ|ಎಕರೆಗಳು|ಗುಂಟೆ|ಗುಂಟೆಗಳು|gunta|guntas|एकड़|एकड़)/i
  );

  if (soil && season && water && rainfall !== null && landMatch) {
    const landSize = Number(landMatch[1]);
    const unitText = landMatch[2].toLowerCase();
    const landUnit = /gunta|ಗುಂಟೆ/.test(unitText) ? "gunta" : "acre";

    const result = getRecommendations({
      soil,
      season,
      water,
      rainfall,
      landSize,
      landUnit
    }, language);

    if (!result.bestCrop) {
      return res.json({
        success: true,
        answer: a.noCrops
      });
    }

  const safeMoney = value =>
  Number.isFinite(value)
    ? "₹" + value.toLocaleString("en-IN")
    : {
        en: "Data not available",
        kn: "ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ",
        hi: "जानकारी उपलब्ध नहीं है"
      }[language];

const financialLabels = {
  en: ["Investment", "Income", "Profit"],
  kn: ["ಹೂಡಿಕೆ", "ಆದಾಯ", "ಲಾಭ"],
  hi: ["लागत", "आय", "लाभ"]
}[language];

const list = result.recommendations.map((crop, index) =>
  `${index + 1}. ${crop.name}\n` +
  `${financialLabels[0]}: ${safeMoney(crop.cost)}\n` +
  `${financialLabels[1]}: ${safeMoney(crop.income)}\n` +
  `${financialLabels[2]}: ${safeMoney(crop.profit)}`
).join("\n\n");

    return res.json({
      success: true,
     answer: {
  en: "Potential crop matches",
  kn: "ಸಂಭಾವ್ಯ ಸೂಕ್ತ ಬೆಳೆಗಳು",
  hi: "संभावित उपयुक्त फसलें"
}[language] + "\n\n" +
list + "\n\n" +
{
  en: "Financial values are sample estimates. Actual profit may vary.",
  kn: "ಇವು ಮಾದರಿ ಅಂದಾಜುಗಳು. ನಿಜವಾದ ಲಾಭ ಬದಲಾಗಬಹುದು.",
  hi: "ये उदाहरण आधारित अनुमान हैं। वास्तविक लाभ बदल सकता है।"
}[language]
    });
  }

const farmingQuestion =
    /crop|farm|agriculture|rain|soil|water|irrigation|season|acre|gunta|land|fertilizer|manure|seed|planting|cultivation|harvest|pest|disease|profit|income|yield|ಬೆಳೆ|ಕೃಷಿ|ಮಣ್ಣು|ಮಣ್ಣಿನ|ಮಳೆ|ನೀರು|ನೀರಿನ|ನೀರಾವರಿ|ಎಕರೆ|ಗುಂಟೆ|ಜಮೀನು|ಜಮೀನಿನ|ಭೂಮಿ|ಗೊಬ್ಬರ|ಬೀಜ|ನಾಟಿ|ಬಿತ್ತನೆ|ಕೊಯ್ಲು|ಕೀಟ|ರೋಗ|ಲಾಭ|ಆದಾಯ|ಇಳುವರಿ|ಫಸಲು|फसल|खेती|कृषि|मिट्टी|पानी|सिंचाई|जमीन|खाद|बीज|कीट|रोग|लाभ|कटाई|plant|tree|leaf|leaves|root|fruit|flower|coconut|arecanut|paddy|rice|maize|banana|mango|vegetable|fungus|fungal|organic|compost|ಅಡಿಕೆ|ತೆಂಗು|ಭತ್ತ|ಗಿಡ|ಮರ|ಎಲೆ|ಬೇರು|ಹಣ್ಣು|ಹೂವು|ಕಾಯಿ|ಬಾಳೆ|ರಾಗಿ|ತರಕಾರಿ|ಶಿಲೀಂಧ್ರ|ಒಣಗ|ಕೊಳೆ|पौधा|पेड़|पत्ती|पत्ते|जड़|फल|फूल|नारियल|सुपारी|धान|गेहूं|मक्का|केला|सब्जी/i
    .test(message);


const unrelatedAnswers = {
  en: "Sorry! I am SmartCrop, your farming assistant. Please ask questions related to agriculture.",

  kn: "ಕ್ಷಮಿಸಿ! ನಾನು SmartCrop ಕೃಷಿ ಸಹಾಯಕ. ದಯವಿಟ್ಟು ಕೃಷಿಗೆ ಸಂಬಂಧಿಸಿದ ಪ್ರಶ್ನೆಗಳನ್ನು ಮಾತ್ರ ಕೇಳಿ.",

  hi: "क्षमा करें! मैं SmartCrop कृषि सहायक हूँ। कृपया कृषि से संबंधित प्रश्न पूछें।"
};

let answer = farmingQuestion
  ? a.askDetails
  : unrelatedAnswers[language];

  if (/hello|ನಮಸ್ಕಾರ|ಹಾಯ್|नमस्ते|हाय/.test(message)) {
    answer = a.greeting;
  } else if (/soil|ಮಣ್ಣು|ಮಣ್ಣಿನ|मिट्टी/.test(message)) {
    answer = a.soil;

} else if (/water|irrigation|ನೀರು|ನೀರಿನ|ನೀರಾವರಿ|पानी|सिंचाई/.test(message)) {

    answer = a.water;
  } else if (/fertilizer|manure|ಗೊಬ್ಬರ|खाद|उर्वरक/.test(message)) {
    answer = a.fertilizer;
  } else if (/pest|insect|ಕೀಟ|ಹುಳು|कीट|कीड़ा/.test(message)) {
    answer = a.pest;
  } else if (/weather|ಹವಾಮಾನ|मौसम/.test(message)) {
    answer = a.weather;
  }
// -------- OLLAMA AI FALLBACK --------

if (
  process.env.SMARTCROP_AI === "true" &&
  farmingQuestion &&
  ["en", "kn", "hi"].includes(language)
) {
  try {

    const lowWaterCropQuestion =
      /less water|low water|little water|water shortage|ಕಡಿಮೆ\s*ನೀರ|ನೀರ.{0,20}ಕೊರತೆ|कम\s*पानी/i.test(message) &&
      /crop|ಬೆಳೆ|फसल/i.test(message) &&
      !/fertilizer|disease|pest|ಗೊಬ್ಬರ|ರೋಗ|ಕೀಟ|खाद|रोग|कीट/i.test(message);

    if (lowWaterCropQuestion) {

      const lowWaterAnswers = {
        en: `Crops suitable for relatively low-water conditions:

1. Finger millet (Ragi)
2. Pearl millet (Bajra)
3. Sorghum (Jowar)
4. Horse gram
5. Green gram
6. Sesame

Choose crops based on soil, season and local rainfall.

Avoid water-intensive crops such as sugarcane when water is limited.`,

        kn: `ಕಡಿಮೆ ನೀರಿನಲ್ಲಿ ಬೆಳೆಯಲು ಸೂಕ್ತವಾದ ಕೆಲವು ಬೆಳೆಗಳು:

1. ರಾಗಿ
2. ಸಜ್ಜೆ
3. ಜೋಳ
4. ಹುರುಳಿ
5. ಹೆಸರುಕಾಳು
6. ಎಳ್ಳು

ಮಣ್ಣಿನ ವಿಧ, ಋತು ಮತ್ತು ಸ್ಥಳೀಯ ಮಳೆಯ ಪ್ರಮಾಣಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಬೆಳೆ ಆಯ್ಕೆ ಮಾಡಿ.

ನೀರಿನ ಕೊರತೆ ಇದ್ದಾಗ ಕಬ್ಬಿನಂತಹ ಹೆಚ್ಚು ನೀರು ಬೇಕಾಗುವ ಬೆಳೆಗಳನ್ನು ತಪ್ಪಿಸಿ.`,

        hi: `कम पानी में उगाई जाने वाली कुछ उपयुक्त फसलें:

1. रागी
2. बाजरा
3. ज्वार
4. कुल्थी
5. मूंग
6. तिल

मिट्टी, मौसम और स्थानीय वर्षा के अनुसार फसल चुनें।

पानी की कमी होने पर गन्ने जैसी अधिक पानी वाली फसलों से बचें।`
      };

      answer = lowWaterAnswers[language];

    } else {

      const aiResponse = await require("./geminiAI").geminiChat("http://127.0.0.1:11434/api/chat",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            model: "gemma3:4b",
            stream: false,
            messages: [
              {
                role: "system",
                content: `You are SmartCrop, an agricultural assistant for Karnataka farmers.

Understand questions in Kannada, Hindi and English.
Answer directly in ${{en: "English", kn: "Kannada", hi: "Hindi"}[language]}.
Use the native script for Kannada and Hindi, keeping necessary scientific names and units intact.

Answer the exact agricultural question.
Give 4 to 6 short practical points.
Use simple words.
Consider Karnataka farming conditions.
Do not invent facts, prices or chemical dosages.
Answer cultivation questions about all agricultural crops, including coconut, arecanut and sugarcane.
Never refuse a question simply because the crop requires more water.
Explain soil, climate, planting, irrigation, fertilizer, pest management and harvesting when relevant.
Do not classify water-intensive crops as drought-resistant without reliable evidence.
For low-water farms, explain suitable alternatives.
Use clear and natural language suitable for farmers.
When answering in Kannada or Hindi, avoid unnecessary English words.
Reject only unrelated non-agricultural questions.
Consider millets, pulses and sesame for low-water conditions.
Distinguish general guidance from farm-specific advice.
If information is uncertain, explain the uncertainty.
Reject unrelated questions politely.
Use plain text without Markdown formatting.`
              },
              {
                role: "user",
                content: message
              }
            ],
            options: {
              temperature: 0.1,
              num_predict: 150,
              num_ctx: 2048
            },
            keep_alive: "2h"
          }),
          signal: AbortSignal.timeout(120000)
        }
      );

      if (!aiResponse.ok) {
        throw new Error("Ollama request failed");
      }

      const aiData = await aiResponse.json();

      const directAnswer = aiData.message?.content
        ?.replace(/\*\*/g, "")
        .replace(/^#{1,6}\s+/gm, "")
        .trim();

      if (!directAnswer) {
        throw new Error("Empty AI response");
      }

      const { translateText, validTranslation } = require("./translationManager");
      if (language === "en" || validTranslation(directAnswer, language)) {

        // A normal multilingual answer uses one AI call instead of two.
        answer = directAnswer;

      } else {

        const translated = await translateText(
          directAnswer,
          language
        );

        if (
          typeof translated !== "string" ||
          !translated.trim()
        ) {
          throw new Error("Translation failed");
        }

        const letters = translated.match(/\p{L}/gu) || [];

        const script = language === "kn"
          ? /\p{Script=Kannada}/u
          : /\p{Script=Devanagari}/u;

        const validLanguage =
          letters.length > 0 &&
          letters.filter(letter => script.test(letter))
            .length / letters.length >= 0.5;

        if (!validLanguage) {
          throw new Error("Translation language validation failed");
        }

        answer = translated.trim();

      }
    }

  } catch (error) {

    console.log("SmartCrop AI:", error.message);

    const fallback = {
      en: "Sorry, a reliable answer is temporarily unavailable. Please try again or use the crop information section.",
      kn: "ಕ್ಷಮಿಸಿ, ಸದ್ಯಕ್ಕೆ ವಿಶ್ವಾಸಾರ್ಹ ಉತ್ತರ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಬೆಳೆ ಮಾಹಿತಿ ವಿಭಾಗವನ್ನು ಬಳಸಿ.",
      hi: "क्षमा करें, अभी विश्वसनीय उत्तर उपलब्ध नहीं है। कृपया दोबारा प्रयास करें या फसल जानकारी अनुभाग देखें।"
    };

    answer = fallback[language];

  }
}

// -------- END OLLAMA AI FALLBACK --------
  res.json({
    success: true,
    answer
  });
});

// ---------------- START SERVER ----------------
// ---------------- KANNADA VOICE API ----------------

app.post("/api/kannada-voice", (req, res) => {

    if (!req.session.user) {
        return res.status(401).json({
            error: "Please login first"
        });
    }

    const text = req.body?.text;

    if (
        typeof text !== "string" ||
        !text.trim() ||
        text.length > 5000
    ) {
        return res.status(400).json({
            error: "Invalid text"
        });
    }

    const { spawn } = require("child_process");

    const python = spawn("python", [
        path.join(__dirname, "kannada_voice.py")
    ]);

    const audio = [];
    let errorMessage = "";

    const timer = setTimeout(() => {
        python.kill();

        if (!res.headersSent && !res.destroyed) {
            res.status(504).json({
                error: "Voice generation timed out"
            });
        }
    }, 60000);

    // Stop the Python worker if the user cancels or closes the request.
    res.once("close", () => {
        if (!res.writableEnded) {
            clearTimeout(timer);
            python.kill();
        }
    });

    python.stdout.on("data", data => {
        audio.push(data);
    });

    python.stderr.on("data", data => {
        errorMessage += data.toString();
    });

    python.stdin.on("error", error => {
        console.error(error.message);
    });

    python.on("error", error => {
        clearTimeout(timer);
        console.error(error.message);

        if (!res.headersSent && !res.destroyed) {
            res.status(500).json({
                error: "Python could not start"
            });
        }
    });

    python.on("close", code => {

        clearTimeout(timer);

        if (res.headersSent || res.destroyed) return;

        if (code !== 0 || audio.length === 0) {
            console.error(errorMessage);

            return res.status(500).json({
                error: "Kannada voice generation failed"
            });
        }

        res.setHeader("Content-Type", "audio/mpeg");
        res.send(Buffer.concat(audio));

    });

    python.stdin.end(text, "utf8");

});

console.log("Kannada Voice API Enabled!");
// -------- AI CROP DISEASE DETECTION --------

let diseaseAnalysisBusy = false;

const diseaseJobs = new Map();

app.get("/api/disease-result/:id", (req, res) => {
  res.set("Cache-Control", "no-store");

  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      answer: "Please login first."
    });
  }

  const job = diseaseJobs.get(req.params.id);

  if (!job || job.owner !== req.sessionID) {
    return res.status(404).json({
      success: false,
      answer: "Analysis expired. Please try again."
    });
  }

  return res.json({
    success: true,
    status: job.status,
    result: job.result
  });
});

app.post("/api/disease-detection", async (req, res) => {
  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      answer: "Please login first."
    });
  }

  if (diseaseAnalysisBusy) {
    return res.status(429).json({
      success: false,
      answer: "AI is busy. Please try again shortly."
    });
  }

  const jobId = require("crypto").randomUUID();

  const job = {
    owner: req.sessionID,
    status: "processing",
    result: null
  };

  diseaseJobs.set(jobId, job);

  const backgroundResponse = {
    status() {
      return this;
    },
    json(data) {
      job.result = data;

      if (data.success === true && data.validCrop === true) {
        saveFarmerHistory(
          req.session.user,
          "disease",
          { language: req.body.language },
          data
        );
      }
      job.status = "completed";
      return this;
    }
  };

  res.status(202).json({
    success: true,
    jobId
  });

  setTimeout(() => {
    diseaseJobs.delete(jobId);
  }, 600000).unref();

  try {
    await runDiseaseAnalysis(req, backgroundResponse);
  } catch (error) {
    job.status = "completed";
    job.result = {
      success: false,
      answer: "Analysis failed. Please try again."
    };
  }
});

async function runDiseaseAnalysis(req, res) {

  const { image, language } = req.body || {};

  const lang = ["en", "kn", "hi"].includes(language)
    ? language : "en";

  const messages = {
    en: {
      invalid: "This is not a clear crop image. Please upload a clear photo of a crop or leaf.",
      busy: "AI is busy. Please try again shortly.",
      error: "Unable to analyse this image. Please try again.",
      disabled: "Local AI is not enabled."
    },
    kn: {
      invalid: "ಇದು ಸ್ಪಷ್ಟವಾದ ಬೆಳೆಯ ಚಿತ್ರವಲ್ಲ. ದಯವಿಟ್ಟು ಬೆಳೆ ಅಥವಾ ಎಲೆಯ ಸ್ಪಷ್ಟ ಚಿತ್ರವನ್ನು ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.",
      busy: "AI ಕಾರ್ಯನಿರತವಾಗಿದೆ. ದಯವಿಟ್ಟು ಸ್ವಲ್ಪ ಸಮಯದ ನಂತರ ಪ್ರಯತ್ನಿಸಿ.",
      error: "ಚಿತ್ರವನ್ನು ವಿಶ್ಲೇಷಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
      disabled: "AI ಸೇವೆ ಸಕ್ರಿಯವಾಗಿಲ್ಲ."
    },
    hi: {
      invalid: "यह फसल की स्पष्ट तस्वीर नहीं है। कृपया फसल या पत्ती की स्पष्ट तस्वीर अपलोड करें।",
      busy: "AI व्यस्त है। कृपया थोड़ी देर बाद प्रयास करें।",
      error: "चित्र का विश्लेषण नहीं हो सका। फिर से प्रयास करें।",
      disabled: "AI सेवा सक्रिय नहीं है।"
    }
  };

  const msg = messages[lang];

  if (!req.session?.user) {
    return res.status(401).json({
      success: false,
      answer: "Please login first."
    });
  }

  if (process.env.SMARTCROP_AI !== "true") {
    return res.status(503).json({
      success: false,
      answer: msg.disabled
    });
  }

  if (typeof image !== "string" || !image) {
    return res.status(400).json({
      success: false,
      answer: msg.invalid
    });
  }

  const cleanImage = image.replace(
    /^data:image\/(jpeg|png|webp);base64,/i, ""
  );

  if (
    cleanImage.length > 7000000 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(cleanImage)
  ) {
    return res.status(400).json({
      success: false,
      answer: msg.invalid
    });
  }

  if (diseaseAnalysisBusy) {
    return res.status(429).json({
      success: false,
      answer: msg.busy
    });
  }

  diseaseAnalysisBusy = true;

  try {

    const response = await require("./geminiAI").geminiChat("http://127.0.0.1:11434/api/chat",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        signal: AbortSignal.timeout(180000),

        body: JSON.stringify({
          model: "gemma3:4b",
          stream: false,
          keep_alive: "2h",
          format: "json",

          messages: [
            {
              role: "system",
              content: `
You are an agricultural and botanical image analysis assistant.

Identify the actual main subject in the image.

Accept crops, flowers, ornamental plants, garden plants,
trees, leaves, stems, fruits, vegetables, roots and seeds.

Reject unrelated images or images without a visible plant.

Analyse visible plant characteristics carefully.

Return JSON only:
{
  "validCrop": false,
  "object": "",
  "crop": "",
  "health": "",
  "symptoms": "",
  "disease": "",
  "causes": "",
  "prevention": "",
  "action": ""
}

For clearly visible plants, set validCrop to true.

Identify the plant name when supported by visible features.
If the species is unknown, describe the visible plant type.

Distinguish healthy appearance, possible disease,
pest damage, physical damage and insufficient evidence.

If no visible disease symptoms are present:
- health: Appears healthy
- symptoms: No obvious visible disease symptoms
- disease: No visible disease detected
- causes: Not applicable
- prevention: Suitable routine plant care
- action: Monitor plant health regularly

If symptoms are visible, explain them and provide
possible causes and safe practical recommendations.

Do not confuse normal flower colours or natural leaf
patterns with disease symptoms.

Do not repeatedly use the word Uncertain.
Explain what cannot be identified and why.
Request a clearer photo when necessary.

Fill every field using short and simple English.
Never invent plant names, diseases or chemical dosages.
Never guarantee diagnosis from a photograph.
Provide preliminary assessment only.
`
            },
            {
              role: "user",
              content: "Identify and analyse the visible plant, flower, leaf, fruit or crop.",
              images: [cleanImage]
            }
          ],

          options: {
            temperature: 0,
            num_predict: 220,
            num_ctx: 4096
          }
        })
      }
    );

    if (!response.ok) {
      throw new Error("Ollama request failed");
    }

    const result = await response.json();

    const report = JSON.parse(
      result.message?.content || "{}"
    );

    console.log("Image validation:", report);

    const object = String(report.object || "");

    const unrelated =
      /laptop|computer|keyboard|phone|vehicle|car\b|bike|person|human|furniture|building|screen|animal/i;

    if (
      report.validCrop !== true ||
      !object.trim() ||
      unrelated.test(object) ||
      typeof report.crop !== "string" ||
      !report.crop.trim()
    ) {
      return res.json({
        success: true,
        validCrop: false,
        answer: msg.invalid
      });
    }

    const safe = (value, fallback) => {
      if (typeof value !== "string" || !value.trim()) {
        return fallback;
      }

      if (/^(uncertain|unknown|not sure|undetermined)$/i.test(value.trim())) {
        return fallback;
      }

      return value.trim();
    };

    let answer = [
      "1. Plant Name: " + safe(report.crop, "Plant species could not be identified from this photo."),
      "2. Plant Health: " + safe(report.health, "Health cannot be assessed from this image alone."),
      "3. Visible Symptoms: " + safe(report.symptoms, "Insufficient detail to assess visible symptoms."),
      "4. Possible Disease: " + safe(report.disease, "A specific disease cannot be identified from this photo."),
      "5. Possible Causes: " + safe(report.causes, "More information is needed to determine the cause."),
      "6. Prevention Methods: " + safe(report.prevention, "Monitor the plant and maintain suitable growing conditions."),
      "7. Recommended Action: " + safe(report.action, "Upload clear photos of the whole plant and affected areas."),
      "Note: This is a preliminary AI assessment, not a confirmed diagnosis."
    ].join("\n\n");

    if (lang === "kn" || lang === "hi") {
      const { translateText } =
        require("./translationManager");

      answer = await translateText(answer, lang);

      if (typeof answer !== "string" || !answer.trim()) {
        throw new Error("Translation failed");
      }
    }

    return res.json({
      success: true,
      validCrop: true,
      answer
    });

  } catch (error) {

    console.error(
      "Disease detection error:",
      error.message
    );

    return res.status(503).json({
      success: false,
      answer: msg.error
    });

  } finally {
    diseaseAnalysisBusy = false;
  }

}

// -------- END DISEASE DETECTION --------
const server = app.listen(PORT, "0.0.0.0");

server.on("listening", () => {
  console.log(`SmartCrop running at http://localhost:${PORT}`);
  console.log("Server successfully listening!");
});

server.on("error", (error) => {
  console.error("SERVER ERROR:", error);
  process.exit(1);
});
