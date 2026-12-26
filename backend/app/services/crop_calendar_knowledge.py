from datetime import date, timedelta
from typing import Any, Dict, List, Optional


AP_LOCATIONS = {
    "andhra pradesh",
    "ap",
    "kanuru",
    "vijayawada",
    "guntur",
    "amaravati",
    "tenali",
    "machilipatnam",
    "rajahmundry",
    "kakinada",
    "visakhapatnam",
    "vizag",
    "tirupati",
    "nellore",
    "kurnool",
    "anantapur",
    "kadapa",
    "ongole",
    "eluru",
    "srikakulam",
    "vizianagaram",
    "chittoor",
}


def is_andhra_pradesh_location(location: str) -> bool:
    loc = (location or "").strip().lower()
    if not loc:
        return False
    return any(token in loc for token in AP_LOCATIONS)


def infer_season(planting_date: date, explicit_season: Optional[str] = None) -> str:
    if explicit_season and explicit_season.strip():
        return explicit_season.strip()
    month = planting_date.month
    if 6 <= month <= 10:
        return "Kharif (Monsoon)"
    if month in (11, 12, 1, 2):
        return "Rabi (Post-Monsoon)"
    return "Zaid / Summer"


# Verified stage-based lifecycle schedules (offset days relative to planting_date).
# Negative offsets represent pre-sowing/land preparation steps.
# Quantitative fertilizer/pesticide dosages are intentionally omitted so farmers follow
# soil-test results and local ICAR / State Agricultural University guidance.
CROP_STAGE_TEMPLATES: Dict[str, Dict[str, Any]] = {
    "Rice": {
        "default_duration_days": 125,
        "source_base": "ICAR - Indian Institute of Rice Research (IIRR) & ANGRAU Paddy Package of Practices",
        "stages": [
            {
                "stage": "Land Preparation",
                "activity": "Land Preparation & Puddling",
                "start_offset": -14,
                "end_offset": -4,
                "description": "Plough the main field, incorporate organic manure, and puddle evenly before transplanting.",
                "why_important": "Proper puddling reduces water percolation losses, levels the field, and suppresses early weeds.",
                "instructions": "Plough 2–3 times, incorporate well-decomposed FYM/green manure, and level the field before flooding.",
                "precautions": "Avoid puddling during heavy rainfall that may breach field bunds; repair bunds beforehand.",
            },
            {
                "stage": "Seed Selection and Seed Treatment",
                "activity": "Seed Selection & Seed Treatment",
                "start_offset": -3,
                "end_offset": -1,
                "description": "Select certified paddy seed and treat against seed-borne pathogens prior to nursery soaking.",
                "why_important": "Healthy, treated seed lowers early seedling blight, blast, and bakanae incidence.",
                "instructions": "Remove unfilled grains in clean water and follow local agricultural extension seed-treatment guidelines.",
                "precautions": "Do not use unlabeled seed lots; wear protective gloves when handling treated seed.",
            },
            {
                "stage": "Nursery Preparation",
                "activity": "Nursery Bed Preparation & Sowing",
                "start_offset": 0,
                "end_offset": 20,
                "description": "Prepare raised nursery beds with drainage channels and sow pre-germinated paddy seeds.",
                "why_important": "Vigorous, disease-free seedlings establish faster after transplanting.",
                "instructions": "Keep nursery soil moist without deep standing water during germination and scout seedlings for blast.",
                "precautions": "Avoid overcrowding in the nursery bed and prevent water stagnation after heavy rain.",
            },
            {
                "stage": "Seedling Transplanting",
                "activity": "Seedling Transplanting",
                "start_offset": 21,
                "end_offset": 25,
                "description": "Transplant healthy 21–25 day old seedlings at uniform spacing in shallow standing water.",
                "why_important": "Timely transplanting maximizes tillering potential and uniform canopy establishment.",
                "instructions": "Uproot seedlings gently to protect roots, transplant shallowly at recommended spacing, and maintain a thin water film.",
                "precautions": "Avoid deep planting or transplanting wilted seedlings during peak midday heat.",
            },
            {
                "stage": "Vegetative Growth",
                "activity": "Vegetative Growth & Weed Management",
                "start_offset": 26,
                "end_offset": 40,
                "description": "Keep the crop weed-free and maintain shallow moisture during early vegetative establishment.",
                "why_important": "Early weeds compete strongly for nutrients and light during crop establishment.",
                "instructions": "Use a conoweeder or hand weeding before weeds set seed; scout for early leaf folder or stem borer.",
                "precautions": "Never apply post-emergence herbicides during windy or rainy weather.",
            },
            {
                "stage": "Active Tillering",
                "activity": "Active Tillering & Nutrient Care",
                "start_offset": 41,
                "end_offset": 58,
                "description": "Encourage productive tillers with shallow irrigation and soil-test guided split nutrition.",
                "why_important": "Effective tiller count formed now directly determines panicle density and yield.",
                "instructions": "Practice alternate wetting and drying where suitable and use a Leaf Color Chart (LCC) before top-dressing.",
                "precautions": "Avoid excess nitrogen in humid weather as it increases Leaf Blast and Brown Plant Hopper risk.",
            },
            {
                "stage": "Panicle Initiation",
                "activity": "Panicle Initiation & Pest Scouting",
                "start_offset": 59,
                "end_offset": 72,
                "description": "Support panicle formation with steady moisture and weekly scouting for blast, blight, and BPH.",
                "why_important": "Stress or disease during panicle initiation reduces spikelet count per panicle.",
                "instructions": "Maintain shallow standing moisture and inspect lower leaf sheaths across the plot.",
                "precautions": "Avoid unnecessary broad-spectrum spraying that harms beneficial field predators.",
            },
            {
                "stage": "Flowering",
                "activity": "Flowering & Neck Blast Protection",
                "start_offset": 73,
                "end_offset": 90,
                "description": "Protect the crop from moisture stress and neck blast during panicle emergence and flowering.",
                "why_important": "Moisture stress or neck blast during flowering causes spikelet sterility and chaffy grains.",
                "instructions": "Maintain consistent shallow moisture and inspect emerging panicle necks for dark lesions.",
                "precautions": "Avoid foliar spraying during peak morning pollination hours.",
            },
            {
                "stage": "Grain Filling",
                "activity": "Grain Filling & Pre-Harvest Drainage",
                "start_offset": 91,
                "end_offset": 114,
                "description": "Regulate moisture during milk/dough stages and drain standing water 10–15 days before harvest.",
                "why_important": "Steady moisture ensures plump grain weight while timely drainage promotes uniform ripening.",
                "instructions": "Keep soil moist through milk stage, then open field outlets once lower grains reach hard-dough.",
                "precautions": "Check the 7-day weather forecast before draining if heavy showers are expected.",
            },
            {
                "stage": "Harvesting",
                "activity": "Harvesting & Safe Grain Drying",
                "start_offset": 115,
                "end_offset": 125,
                "description": "Harvest when 80–85% of panicles turn straw-colored and dry grains safely.",
                "why_important": "Harvesting at optimal maturity prevents shattering losses and preserves milling quality.",
                "instructions": "Harvest in dry weather, thresh promptly, and dry grain to safe storage moisture.",
                "precautions": "Never stack damp harvested bundles in heaps, which causes fungal discoloration.",
            },
        ],
    },
    "Tomato": {
        "default_duration_days": 115,
        "source_base": "ICAR - Indian Institute of Horticultural Research (IIHR) & ANGRAU Vegetable Production Guide",
        "stages": [
            {
                "stage": "Land Preparation",
                "activity": "Raised Bed Preparation & Solarization",
                "start_offset": -10,
                "end_offset": -2,
                "description": "Deep-plough and form raised beds with drainage channels to prevent root rot.",
                "why_important": "Tomatoes are highly sensitive to waterlogging and soil-borne wilt pathogens.",
                "instructions": "Incorporate well-rotted compost/FYM into raised beds and lay drip lines or mulching sheet if used.",
                "precautions": "Avoid planting in poorly drained low-lying patches.",
            },
            {
                "stage": "Nursery & Transplanting",
                "activity": "Healthy Seedling Transplanting & Staking Setup",
                "start_offset": 0,
                "end_offset": 5,
                "description": "Transplant 25–30 day old virus-free seedlings in the late afternoon.",
                "why_important": "Evening transplanting reduces transplant shock and improves root establishment.",
                "instructions": "Irrigate lightly right after transplanting and inspect seedlings for leaf curl or damping-off.",
                "precautions": "Discard seedlings showing stunting or mosaic symptoms before planting.",
            },
            {
                "stage": "Vegetative Growth",
                "activity": "Staking, Pruning & Early Weed Control",
                "start_offset": 15,
                "end_offset": 35,
                "description": "Provide bamboo/wire stakes and remove lower diseased or ground-touching leaves.",
                "why_important": "Staking keeps foliage and fruit off wet soil, cutting Early Blight and fruit rot risk.",
                "instructions": "Tie main stems loosely to stakes and clear weeds around the root zone.",
                "precautions": "Sanitize pruning tools between plants if bacterial spot is suspected.",
            },
            {
                "stage": "Flowering & Fruit Set",
                "activity": "Moisture Uniformity & Blossom Protection",
                "start_offset": 36,
                "end_offset": 62,
                "description": "Maintain steady soil moisture and monitor for fruit borer or blossom drop.",
                "why_important": "Erratic watering during flowering causes Blossom End Rot and flower drop.",
                "instructions": "Irrigate at the root zone (drip/furrow) rather than overhead; scout flower clusters for pests.",
                "precautions": "Avoid overhead sprinkling in humid evenings to prevent Late Blight.",
            },
            {
                "stage": "Pest & Disease Monitoring",
                "activity": "Blight, Leaf Curl & Fruit Borer Scouting",
                "start_offset": 25,
                "end_offset": 90,
                "description": "Inspect leaves and developing fruits weekly for Early/Late Blight, Septoria, and whiteflies.",
                "why_important": "Rapid fungal spread during humid weather can defoliate tomato plots within days.",
                "instructions": "Remove severely blighted lower leaves carefully and upload photos to Disease Detection for confirmation.",
                "precautions": "Follow pre-harvest intervals strictly if any plant-protection product is advised by an officer.",
            },
            {
                "stage": "Fruit Development & Harvesting",
                "activity": "Staggered Harvesting & Grading",
                "start_offset": 65,
                "end_offset": 115,
                "description": "Pick mature-green to breaker/red-ripe fruits at regular 3–4 day intervals.",
                "why_important": "Timely picking reduces fruit cracking, sunscald, and secondary rot.",
                "instructions": "Harvest during cool morning hours and store crates in shaded, ventilated areas.",
                "precautions": "Separate any sun-scalded or blossom-end-rot fruits from marketable produce.",
            },
        ],
    },
    "Cotton": {
        "default_duration_days": 160,
        "source_base": "ICAR - Central Institute for Cotton Research (CICR) & ANGRAU Cotton Advisory",
        "stages": [
            {
                "stage": "Land Preparation",
                "activity": "Deep Summer Ploughing & Ridge Formation",
                "start_offset": -14,
                "end_offset": -2,
                "description": "Deep-plough soil to expose pupae and prepare ridges/furrows with drainage.",
                "why_important": "Breaks pest carryover and ensures aeration for cotton's deep taproot.",
                "instructions": "Prepare clean seedbeds and incorporate organic matter prior to sowing.",
                "precautions": "Ensure drainage outlets are clear before monsoon onset.",
            },
            {
                "stage": "Sowing & Germination",
                "activity": "Timely Sowing & Gap Filling",
                "start_offset": 0,
                "end_offset": 12,
                "description": "Sow certified cotton seeds at recommended spacing and fill germination gaps within 10 days.",
                "why_important": "Uniform plant stand supports balanced canopy closure and boll load.",
                "instructions": "Check emergence after 5–7 days and resow missing hills promptly.",
                "precautions": "Avoid sowing into waterlogged soil.",
            },
            {
                "stage": "Vegetative & Weed Control",
                "activity": "Inter-Cultivation & Sucking Pest Scouting",
                "start_offset": 15,
                "end_offset": 45,
                "description": "Perform inter-row weeding and scout undersides of leaves for aphids, jassids, and thrips.",
                "why_important": "Early sucking pests curl leaves and stunt vegetative framework.",
                "instructions": "Keep rows weed-free for the first 45 days; monitor leaf margins for yellowing or curling.",
                "precautions": "Conserve ladybird beetles and chrysopids by avoiding premature chemical sprays.",
            },
            {
                "stage": "Square & Flowering",
                "activity": "Square Retention & Bollworm Monitoring",
                "start_offset": 46,
                "end_offset": 90,
                "description": "Install pheromone traps and monitor squares/flowers for Pink Bollworm and moisture stress.",
                "why_important": "Square and flower shedding directly reduces final boll count.",
                "instructions": "Check rosetted flowers weekly and provide supplemental irrigation if dry spells occur.",
                "precautions": "Avoid waterlogging during heavy monsoon rains.",
            },
            {
                "stage": "Boll Development",
                "activity": "Boll Protection & Leaf Spot Inspection",
                "start_offset": 91,
                "end_offset": 130,
                "description": "Monitor developing bolls and foliage for Bacterial Blight, Alternaria leaf spot, and boll rot.",
                "why_important": "Healthy upper canopy leaves supply carbohydrates needed for boll weight and fiber quality.",
                "instructions": "Inspect lower and middle leaves; avoid excess late nitrogen.",
                "precautions": "Do not allow stagnant water inside furrows.",
            },
            {
                "stage": "Harvesting",
                "activity": "Clean Dry-Weather Picking",
                "start_offset": 131,
                "end_offset": 160,
                "description": "Pick fully burst dry bolls in multiple clean pickings.",
                "why_important": "Clean picking prevents trash contamination and staining of lint.",
                "instructions": "Pick after morning dew evaporates and store dry kapas in clean bags.",
                "precautions": "Keep stained or bollworm-damaged bolls separate from clean lint.",
            },
        ],
    },
    "Chili": {
        "default_duration_days": 140,
        "source_base": "ICAR - IIHR & ANGRAU Chilli Cultivation Package (Guntur / AP Practices)",
        "stages": [
            {
                "stage": "Land Preparation",
                "activity": "Raised Bed & Drainage Preparation",
                "start_offset": -10,
                "end_offset": -2,
                "description": "Prepare fine-tilth raised beds with proper drainage furrows.",
                "why_important": "Prevents Phytophthora root rot and wilt in heavy black or loamy soils.",
                "instructions": "Incorporate decomposed organic compost and level beds evenly.",
                "precautions": "Avoid poorly drained depressions.",
            },
            {
                "stage": "Transplanting",
                "activity": "Seedling Transplanting & Shade/Moisture Care",
                "start_offset": 0,
                "end_offset": 7,
                "description": "Transplant healthy 35–40 day old seedlings in cool evening hours.",
                "why_important": "Strong root establishment minimizes early wilting and viral susceptibility.",
                "instructions": "Water lightly after planting and monitor for cutworms or damping-off.",
                "precautions": "Remove and destroy any seedlings showing leaf curl symptoms.",
            },
            {
                "stage": "Vegetative Growth",
                "activity": "Weeding, Earthing Up & Thrips/Mite Scouting",
                "start_offset": 15,
                "end_offset": 45,
                "description": "Control weeds and inspect shoot tips for upward/downward leaf curling caused by thrips and mites.",
                "why_important": "Chilli leaf curl complex severely reduces branching and flowering.",
                "instructions": "Inspect young apical leaves with a hand lens; maintain clean field borders.",
                "precautions": "Avoid overhead irrigation that splashes soil-borne spores onto foliage.",
            },
            {
                "stage": "Flowering & Fruit Set",
                "activity": "Flower Retention & Anthracnose Prevention",
                "start_offset": 46,
                "end_offset": 85,
                "description": "Maintain even moisture and inspect fruits/leaves for Anthracnose (die-back) and Cercospora spot.",
                "why_important": "Moisture stress causes flower drop while humidity triggers fruit rot.",
                "instructions": "Irrigate at regular intervals without waterlogging; scout after every rain event.",
                "precautions": "Avoid working in wet foliage to prevent mechanical disease spread.",
            },
            {
                "stage": "Harvesting",
                "activity": "Red/Green Pod Picking & Hygienic Drying",
                "start_offset": 86,
                "end_offset": 140,
                "description": "Harvest mature green or bright-red pods at proper intervals and dry hygienically.",
                "why_important": "Clean drying prevents aflatoxin contamination and preserves pod color.",
                "instructions": "Pick ripe pods carefully and dry on clean tarpaulins or raised drying racks.",
                "precautions": "Protect drying pods from unexpected rain showers.",
            },
        ],
    },
    "Maize": {
        "default_duration_days": 105,
        "source_base": "ICAR - Indian Institute of Maize Research (IIMR) & ANGRAU Maize Practices",
        "stages": [
            {
                "stage": "Land Preparation & Sowing",
                "activity": "Ridge-Furrow Sowing & Drainage Setup",
                "start_offset": -5,
                "end_offset": 3,
                "description": "Prepare well-drained ridges and sow certified maize seed at uniform depth.",
                "why_important": "Maize is sensitive to waterlogging during seedling emergence.",
                "instructions": "Sow on ridges with proper spacing and ensure excess rainwater can drain out.",
                "precautions": "Avoid deep sowing in heavy clay soils.",
            },
            {
                "stage": "Seedling & Weed Control",
                "activity": "Early Weed Control & Fall Armyworm Scouting",
                "start_offset": 10,
                "end_offset": 30,
                "description": "Keep plot weed-free and inspect leaf whorls closely for Fall Armyworm window-pane feeding.",
                "why_important": "Early whorl damage can destroy the growing point if left unchecked.",
                "instructions": "Check 20 plants across the field twice a week; remove weeds early.",
                "precautions": "Follow local extension guidance before applying any whorl treatment.",
            },
            {
                "stage": "Knee-High & Vegetative",
                "activity": "Earthing Up & Nutrient Top-Dressing",
                "start_offset": 25,
                "end_offset": 45,
                "description": "Perform earthing up around stems and apply soil-test guided split nutrition.",
                "why_important": "Earthing up anchors brace roots against wind lodging and improves drainage.",
                "instructions": "Schedule top-dressing when soil is moist, avoiding heavy rain days.",
                "precautions": "Do not disturb shallow roots during inter-cultivation.",
            },
            {
                "stage": "Tasseling & Silking",
                "activity": "Critical Moisture Management at Tasseling",
                "start_offset": 46,
                "end_offset": 70,
                "description": "Ensure zero moisture stress during tasseling, silking, and pollination.",
                "why_important": "Drought during silking causes poor pollination and barren cob tips.",
                "instructions": "Prioritize irrigation during dry spells at this critical window.",
                "precautions": "Inspect leaves for Turcicum/Maydis Leaf Blight lesions.",
            },
            {
                "stage": "Grain Filling & Harvesting",
                "activity": "Cob Maturity Check & Dry Harvesting",
                "start_offset": 71,
                "end_offset": 105,
                "description": "Monitor husk drying and black-layer formation before harvesting and shelling.",
                "why_important": "Harvesting at physiological maturity prevents ear rot and grain shattering.",
                "instructions": "Harvest when husks turn dry and dry cobs promptly to safe moisture.",
                "precautions": "Do not store damp cobs in closed bags.",
            },
        ],
    },
    "Wheat": {
        "default_duration_days": 120,
        "source_base": "ICAR - Indian Institute of Wheat and Barley Research (IIWBR) Package of Practices",
        "stages": [
            {
                "stage": "Land Preparation & Sowing",
                "activity": "Fine Seedbed Preparation & Line Sowing",
                "start_offset": -7,
                "end_offset": 2,
                "description": "Prepare level seedbed and sow certified wheat seed in lines.",
                "why_important": "Uniform sowing depth ensures even germination and strong root crown development.",
                "instructions": "Sow at recommended row spacing in moist soil.",
                "precautions": "Avoid sowing too shallow or in cloddy soil.",
            },
            {
                "stage": "Crown Root Initiation (CRI)",
                "activity": "First Critical Irrigation at CRI Stage",
                "start_offset": 18,
                "end_offset": 25,
                "description": "Provide light irrigation at Crown Root Initiation (around 20–25 days after sowing).",
                "why_important": "CRI is the single most critical irrigation stage for wheat tiller survival.",
                "instructions": "Apply light, uniform irrigation without flooding depressions.",
                "precautions": "Avoid heavy flooding that causes yellowing in clay soils.",
            },
            {
                "stage": "Tillering & Weed Management",
                "activity": "Broadleaf & Grassy Weed Control",
                "start_offset": 26,
                "end_offset": 45,
                "description": "Control weeds such as Phalaris minor and broadleaf weeds during active tillering.",
                "why_important": "Prevents severe yield loss from weed competition.",
                "instructions": "Hand-weed small plots or consult local extension officers for targeted control.",
                "precautions": "Do not spray during high wind or frost.",
            },
            {
                "stage": "Jointing & Booting",
                "activity": "Rust & Leaf Blight Scouting",
                "start_offset": 46,
                "end_offset": 75,
                "description": "Inspect leaves weekly for Yellow/Brown Rust pustules and Septoria/Tan Spot.",
                "why_important": "Flag-leaf diseases during booting sharply reduce grain filling.",
                "instructions": "Check upper leaves early morning and use Disease Detection if rust streaks appear.",
                "precautions": "Avoid unnecessary irrigation in high-wind periods to prevent lodging.",
            },
            {
                "stage": "Flowering & Grain Filling",
                "activity": "Moisture Support & Heat-Stress Watch",
                "start_offset": 76,
                "end_offset": 100,
                "description": "Maintain adequate soil moisture through flowering and milk stage.",
                "why_important": "Terminal heat stress or drought shrivels developing wheat kernels.",
                "instructions": "Give light evening/morning irrigation if temperatures spike, avoiding windy days.",
                "precautions": "Never irrigate when strong winds are forecast to avoid crop lodging.",
            },
            {
                "stage": "Harvesting",
                "activity": "Golden Maturity Harvesting & Threshing",
                "start_offset": 101,
                "end_offset": 120,
                "description": "Harvest when straw turns golden yellow and grains are hard.",
                "why_important": "Timely harvesting avoids shattering and pre-harvest rain damage.",
                "instructions": "Harvest, thresh cleanly, and dry grain before airtight storage.",
                "precautions": "Ensure fire safety around dry straw and threshers.",
            },
        ],
    },
}


def build_schedule_for_crop(
    *,
    crop_type: str,
    planting_date: date,
    field_location: str,
    season: Optional[str] = None,
    expected_duration_days: Optional[int] = None,
) -> Dict[str, Any]:
    """
    Generate verified stage-based activities for a crop.
    Scales offsets proportionally if `expected_duration_days` differs from default.
    """
    resolved_season = infer_season(planting_date, season)
    ap_region = is_andhra_pradesh_location(field_location)

    template = CROP_STAGE_TEMPLATES.get(crop_type)
    is_estimated = False
    if template is None:
        is_estimated = True
        template = {
            "default_duration_days": expected_duration_days or 120,
            "source_base": "ICAR General Crop Husbandry Guidelines (Estimated Schedule)",
            "stages": [
                {
                    "stage": "Land Preparation & Sowing",
                    "activity": "Seedbed Preparation & Sowing",
                    "start_offset": -7,
                    "end_offset": 3,
                    "description": "Prepare well-drained soil and sow certified seed.",
                    "why_important": "Supports uniform germination and root establishment.",
                    "instructions": "Ensure good soil tilth and drainage.",
                    "precautions": "Avoid sowing in waterlogged soil.",
                },
                {
                    "stage": "Vegetative & Weed Control",
                    "activity": "Early Weeding & Crop Scouting",
                    "start_offset": 15,
                    "end_offset": 40,
                    "description": "Remove early weeds and monitor foliage health.",
                    "why_important": "Reduces early nutrient and moisture competition.",
                    "instructions": "Scout weekly for pests and leaf spots.",
                    "precautions": "Avoid unnecessary chemical sprays.",
                },
                {
                    "stage": "Flowering & Fruiting",
                    "activity": "Moisture & Pest Monitoring",
                    "start_offset": 45,
                    "end_offset": 85,
                    "description": "Maintain uniform soil moisture and monitor reproductive stage.",
                    "why_important": "Protects flower set and yield formation.",
                    "instructions": "Adjust irrigation based on local rain forecast.",
                    "precautions": "Avoid waterlogging or severe drought stress.",
                },
                {
                    "stage": "Harvesting",
                    "activity": "Maturity Inspection & Harvesting",
                    "start_offset": 90,
                    "end_offset": 120,
                    "description": "Harvest at physiological maturity and dry produce safely.",
                    "why_important": "Preserves quality and minimizes post-harvest loss.",
                    "instructions": "Harvest during dry weather.",
                    "precautions": "Do not store damp produce.",
                },
            ],
        }

    default_dur = int(template["default_duration_days"])
    scale = (
        float(expected_duration_days) / float(default_dur)
        if expected_duration_days and default_dur > 0
        else 1.0
    )

    source_label = template["source_base"]
    if ap_region and "ANGRAU" not in source_label:
        source_label = f"{source_label}; adapted for Andhra Pradesh ({resolved_season})"

    events: List[Dict[str, Any]] = []
    for idx, st in enumerate(template["stages"], start=1):
        start_off = int(round(st["start_offset"] * scale))
        end_off = int(round(st["end_offset"] * scale))
        if end_off < start_off:
            end_off = start_off

        start_dt = planting_date + timedelta(days=start_off)
        end_dt = planting_date + timedelta(days=end_off)

        instructions = st["instructions"]
        if ap_region:
            instructions = (
                f"{instructions} (AP {resolved_season} note: align field operations with ANGRAU / local KVK advisories.)"
            )

        events.append(
            {
                "stage_order": idx,
                "growth_stage": st["stage"],
                "activity_name": st["activity"],
                "description": st["description"],
                "why_important": st["why_important"],
                "scheduled_start_date": start_dt.isoformat(),
                "scheduled_end_date": end_dt.isoformat(),
                "instructions": instructions,
                "precautions": st["precautions"],
                "source": source_label,
                "is_pre_planting": start_off < 0,
                "is_estimated": is_estimated,
                "is_ai_suggested": False,
            }
        )

    return {
        "season": resolved_season,
        "source": source_label,
        "is_estimated": is_estimated,
        "events": events,
    }
