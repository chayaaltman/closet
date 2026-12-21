// Shared option lists and their Hebrew / English labels.
// Items store the KEY (e.g. "like_new"); the shop shows the label in the chosen language.
window.OPTIONS = {
  category: {
    dress:   { he: "שמלה",      en: "Dress" },
    skirt:   { he: "חצאית",     en: "Skirt" },
    pants:   { he: "מכנסיים",   en: "Pants" },
    top:     { he: "חולצה",     en: "Top" },
    sweater: { he: "סוודר",     en: "Sweater" },
    jacket:  { he: "ז'קט / מעיל", en: "Jacket / Coat" },
    set:     { he: "סט",        en: "Set" },
    shoes:   { he: "נעליים",    en: "Shoes" },
    accessory: { he: "אקססוריז", en: "Accessory" },
    other:   { he: "אחר",       en: "Other" }
  },
  condition: {
    new_with_tag: { he: "חדש עם טיקט",   en: "New with tag" },
    like_new:     { he: "כמו חדש",       en: "Like new" },
    good:         { he: "מצב טוב מאוד",  en: "Very good condition" },
    worn_few:     { he: "מצב טוב",       en: "Good condition" }
  },
  style: {
    casual:   { he: "יומיומי",   en: "Casual" },
    elegant:  { he: "אלגנטי / שבת", en: "Elegant / Shabbat" },
    evening:  { he: "ערב / אירועים", en: "Evening / Events" },
    work:     { he: "עבודה",     en: "Work" },
    sporty:   { he: "ספורטיבי",  en: "Sporty" },
    boho:     { he: "בוהו",      en: "Boho" },
    basic:    { he: "בייסיק",    en: "Basic" }
  },
  length: {
    short: { he: "קצר",       en: "Short" },
    knee:  { he: "עד הברך",   en: "Knee length" },
    midi:  { he: "מידי",      en: "Midi" },
    maxi:  { he: "מקסי",      en: "Maxi" },
    na:    { he: "לא רלוונטי", en: "N/A" }
  },
  season: {
    summer:  { he: "קיץ",       en: "Summer" },
    winter:  { he: "חורף",      en: "Winter" },
    transition: { he: "מעבר",   en: "Spring / Fall" },
    all_year: { he: "כל השנה",  en: "All year" }
  },
  // hex is the swatch shown next to the name
  color: {
    black:  { he: "שחור",   en: "Black",  hex: "#1a1a1a" },
    white:  { he: "לבן",    en: "White",  hex: "#ffffff" },
    cream:  { he: "שמנת / בז'", en: "Cream / Beige", hex: "#e6d8bf" },
    grey:   { he: "אפור",   en: "Grey",   hex: "#9a9a9a" },
    brown:  { he: "חום",    en: "Brown",  hex: "#7a5233" },
    navy:   { he: "כחול כהה", en: "Navy", hex: "#1f2a4d" },
    blue:   { he: "כחול",   en: "Blue",   hex: "#3d7bd9" },
    denim:  { he: "ג'ינס",  en: "Denim",  hex: "#5878a0" },
    green:  { he: "ירוק",   en: "Green",  hex: "#4c8a4f" },
    olive:  { he: "זית",    en: "Olive",  hex: "#7a7a45" },
    yellow: { he: "צהוב / חרדל", en: "Yellow / Mustard", hex: "#e0b83a" },
    orange: { he: "כתום",   en: "Orange", hex: "#e57b2f" },
    red:    { he: "אדום",   en: "Red",    hex: "#c8302c" },
    burgundy: { he: "בורדו", en: "Burgundy", hex: "#6e1f33" },
    pink:   { he: "ורוד",   en: "Pink",   hex: "#ec9fb8" },
    purple: { he: "סגול",   en: "Purple", hex: "#7d4fa3" },
    gold:   { he: "זהב / כסף", en: "Gold / Silver", hex: "linear-gradient(135deg,#d9b54a,#c0c0c0)" },
    print:  { he: "הדפס / פרחוני", en: "Print / Floral", hex: "conic-gradient(#c8302c 0 25%,#e0b83a 0 50%,#4c8a4f 0 75%,#3d7bd9 0)" }
  },
  pickup: {
    tel_mond: { he: "תל מונד",          en: "Tel Mond" },
    talbiya:  { he: "טלביה, ירושלים",   en: "Talbiya, Jerusalem" }
  }
};
